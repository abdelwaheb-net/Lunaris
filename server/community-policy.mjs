// Internal service only. The host verifies the session and provides a transactional repository.
// Do not accept a client-supplied actor or role.
function field(value,max){
  if(typeof value!=='string'||!value.trim()||value.length>max)throw new Error('Invalid field');
  return value.trim();
}

export function createCommunityPolicy(repository){
  if(!repository)throw new Error('Repository required');
  return {
    submit(actor,draft){
      return repository.transaction(async db=>{
        const author=field(actor?.id,128),groupId=field(draft?.groupId,128);
        const membership=await db.activeMembership(groupId,author);
        if(!membership)throw new Error('Forbidden');
        // Explicit allowlist. The journal, photos, site and coordinates are private.
        return db.insertPost({groupId,author,subject:field(draft.subject,120),note:field(draft.note,4000),state:'pending'});
      });
    },
    moderate(actor,id,decision){
      return repository.transaction(async db=>{
        const user=field(actor?.id,128);
        const post=await db.lockPost(field(id,128));
        if(!post||post.author===user||!['pending','reported'].includes(post.state))throw new Error('Forbidden');
        const role=await db.activeMembership(post.groupId,user);
        if(!['moderator','owner'].includes(role)||!['published','rejected'].includes(decision))throw new Error('Forbidden');
        await db.audit({actor:user,post:post.id,decision});
        return db.changeState(post.id,decision);
      });
    },
    report(actor,id,reason){
      return repository.transaction(async db=>{
        const user=field(actor?.id,128);
        const post=await db.lockPost(field(id,128));
        if(!post||post.state!=='published'||!await db.activeMembership(post.groupId,user))throw new Error('Forbidden');
        await db.insertReport({post:post.id,reporter:user,reason:field(reason,500)});
        return db.changeState(post.id,'reported');
      });
    },
    withdraw(actor,id){
      return repository.transaction(async db=>{
        const user=field(actor?.id,128);
        const post=await db.lockPost(field(id,128));
        if(!post||post.author!==user)throw new Error('Forbidden');
        return db.changeState(post.id,'withdrawn');
      });
    }
  };
}
