/* global portalClient */
// Counts only, in an authenticated staff view. Never include a name, a score or a response.
(()=>{
  const link=document.querySelector('[data-wwk-inbox]'), status=link?.querySelector('[data-wwk-status]');
  const host=link?.closest('[data-portal-gradebook],#gradebook'), preview=document.querySelector('[data-portal-preview]');
  if(!host||!status||typeof portalClient==='undefined'||!portalClient)return;
  let seq=0;
  async function update(){
    const request=++seq;
    const viewing=!!preview&&!preview.hidden;
    if(viewing||host.hidden||document.hidden||host.closest('[hidden]')){
      status.textContent='Assessment inbox';
      link.hidden=viewing;
      return;
    }
    link.hidden=false;
    try{
      const {data,error}=await portalClient.rpc('zion_wwk',{op:'count',args:{}});
      if(error)throw error;
      if(seq!==request)return;
      status.textContent=data?data+' teacher action'+(data===1?'':'s')+' waiting · Open inbox':'Assessment inbox · Nothing waiting';
      status.style.fontWeight=data?'700':'';
    }catch{if(seq===request)status.textContent='Open assessment inbox to check for work';}
  }
  const watch=new MutationObserver(update);
  for(let el=host;el&&el!==document.body;el=el.parentElement)watch.observe(el,{attributes:true,attributeFilter:['hidden']});
  if(preview)watch.observe(preview,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',update);
  window.addEventListener('pageshow',update);
  setInterval(update,90000);
  void update();
})();
