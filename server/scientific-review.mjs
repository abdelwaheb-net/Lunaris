// Internal domain service. The authenticated actor comes from the host.
// Review authority belongs to the research project, separately from forum moderation.
export function createScientificReview(repository){
  return async function review(actor,id,decision,reason){
    if(!actor?.id||typeof id!=='string'||!['accepted','rejected'].includes(decision)||
       typeof reason!=='string'||!reason.trim()||reason.length>2000)throw new Error('Invalid review');
    return repository.transaction(async db=>{
      const item=await db.lockContribution(id);
      if(!item||item.state!=='pending'||item.author===actor.id||
        !await db.isScientificReviewer(item.project,actor.id))throw new Error('Forbidden');
      if(!item.source||!item.image||!item.method||!item.submitted)throw new Error('Missing provenance');
      const result={classificationId:id,decision,justification:reason.trim(),reviewer:actor.id,at:Date.now()};
      await db.appendReview(result);
      await db.audit({actor:actor.id,contribution:id,decision});
      await db.setContributionState(id,decision);
      return result;
    });
  };
}
