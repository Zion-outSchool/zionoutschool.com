import { z } from "zod";
import { clients, endpoint, HttpError, quota } from "../_shared/http.ts";
const credentials = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9_]{2,31}$/),
  password: z.string().min(12).max(128),
});
const activation = credentials.extend({
  classCode: z.string().trim().min(1).max(20),
  invitation: z.string().regex(/^[a-f0-9]{40}$/),
});
const recovery = credentials.extend({
  recoveryCode: z.string().regex(/^[a-f0-9]{40}$/),
});
const email = (username: string) => `${username}@students.wordweaver.invalid`;

Deno.serve(
  endpoint(async (body) => {
    const { admin, user } = clients();
    const action = body.action;
    const schema =
      action === "activate"
        ? activation
        : action === "recover"
          ? recovery
          : credentials;
    const parsed = schema.safeParse(body);
    if (!parsed.success)
      throw new HttpError(
        400,
        "Use a username of 3–32 letters, numbers or underscores, starting with a letter, and a password of 12–128 characters. Check your invitation or recovery code.",
      );
    const { username, password } = parsed.data;
    await quota(admin, `auth:${username}`, 10, 900);
    // An additional global budget limits distributed activation abuse without trusting client IP headers.
    await quota(admin, "auth:global", 2000, 60);
    if (action === "signin") {
      const { data, error } = await user.auth.signInWithPassword({
        email: email(username),
        password,
      });
      if (error || !data.session)
        throw new HttpError(401, "Username or password was not recognized.");
      return {
        session: {
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        },
      };
    }
    if (action === "activate") {
      const input = activation.parse(body);
      const lease = crypto.randomUUID();
      const reservation = await admin.rpc("ww_reserve_invite", {
        p_code: input.classCode,
        p_token: input.invitation,
        p_lease: lease,
      });
      if (reservation.error)
        throw new HttpError(
          400,
          "The invitation is invalid, expired, already used, or currently being activated.",
        );
      let newUser: string | undefined;
      let committed = false;
      try {
        const created = await admin.auth.admin.createUser({
          email: email(username),
          password,
          email_confirm: true,
          app_metadata: { role: "student" },
          user_metadata: { display_name: reservation.data.display_name },
        });
        if (created.error || !created.data.user)
          throw new HttpError(
            409,
            "That username is unavailable. Choose another username.",
          );
        newUser = created.data.user.id;
        const finished = await admin.rpc("ww_finish_invite", {
          p_invite: reservation.data.id,
          p_lease: lease,
          p_user: newUser,
          p_username: username,
        });
        if (finished.error)
          throw new HttpError(
            503,
            "Activation could not finish. Please retry shortly.",
          );
        committed = true;
        const signed = await user.auth.signInWithPassword({
          email: email(username),
          password,
        });
        if (signed.error || !signed.data.session)
          return { activated: true, signInRequired: true };
        return {
          activated: true,
          session: {
            access_token: signed.data.session.access_token,
            refresh_token: signed.data.session.refresh_token,
          },
        };
      } finally {
        if (!committed) {
          if (newUser) {
            const cleanup = await admin.auth.admin.deleteUser(newUser);
            if (cleanup.error)
              console.error("activation compensation requires operator review");
          }
          await admin.rpc("ww_release_invite", {
            p_invite: reservation.data.id,
            p_lease: lease,
          });
        }
      }
    }
    if (action === "recover") {
      const input = recovery.parse(body);
      const lease = crypto.randomUUID();
      const reserved = await admin.rpc("ww_reserve_recovery", {
        p_username: username,
        p_token: input.recoveryCode,
        p_lease: lease,
      });
      if (reserved.error || !reserved.data)
        throw new HttpError(
          400,
          "Recovery code is invalid or expired. Ask your teacher for a new code.",
        );
      let success = false;
      try {
        const updated = await admin.auth.admin.updateUserById(reserved.data, {
          password,
        });
        if (updated.error)
          throw new HttpError(
            503,
            "Unable to update the password. Please try again.",
          );
        success = true;
        const signed = await user.auth.signInWithPassword({
          email: email(username),
          password,
        });
        if (signed.error || !signed.data.session)
          return { recovered: true, signInRequired: true };
        const revoked = await admin.auth.admin.signOut(
          signed.data.session.access_token,
          "others",
        );
        if (revoked.error)
          throw new HttpError(
            503,
            "Password updated. Sign in again; ask your teacher to verify session recovery.",
          );
        return {
          recovered: true,
          session: {
            access_token: signed.data.session.access_token,
            refresh_token: signed.data.session.refresh_token,
          },
        };
      } finally {
        await admin.rpc("ww_finish_recovery", {
          p_user: reserved.data,
          p_lease: lease,
          p_success: success,
        });
      }
    }
    throw new HttpError(400, "Unknown sign-in action.");
  }),
);
