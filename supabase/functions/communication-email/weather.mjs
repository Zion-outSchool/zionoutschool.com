// Stop obsolete weather notices immediately before provider handoff. Other mail is unchanged.
/** @returns {Promise<"pending"|"cancelled"|null>} */
export async function weatherEmailGuard(delivery,lookup){
 if(delivery.post_kind!=='announcement')return null;
 try{const result=await lookup(delivery.id);if(result.error)return 'pending';return result.data===true?null:'cancelled';}
 catch{return 'pending';}
}
