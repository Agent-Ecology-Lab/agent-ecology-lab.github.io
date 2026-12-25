// Shared outcome text for the homepage and My Games. No server writes.
function chips(a){
  const current=a*1000,other=10000-current;
  const accepted=other>=4000;
  return {
    label:t("给对方 ","Offered them ")+money(other),
    result:accepted?t("对方接受，你拿到 ","Accepted. You keep ")+money(current):t("对方拒绝，向你还价","Rejected. A counteroffer"),
    explanation:accepted?t("对方至少要 $4,000。你提出给对方 "+money(other)+"，双方当场成交。","They need at least $4,000. Your offer of "+money(other)+" was enough to close immediately."):t("你给的 "+money(other)+" 低于对方的底线 $4,000。现在对方提议平分，轮到你决定。","You offered "+money(other)+", below their $4,000 minimum. They now propose an equal split. It’s your call."),
    lesson:accepted?(current===6000?t("这次你给的正好是对方能接受的最低金额。再多要 $1,000，就会进入下一轮。","You found their exact limit. Asking for $1,000 more would have delayed the deal."):t("对方愿意接受更少。按这局的底线，你还能多争取 "+money(6000-current)+"。","They would have settled for less. You could have kept another "+money(6000-current)+".")):t("第二轮，你的 $5,000 要打九折，实际到手 $4,500。拒绝最后的提议，双方都得 $0。","With the second-round discount, your $5,000 is worth $4,500. If you reject this final offer, both sides get $0.")
  }
}
function resolved(r){
  if(!r.share)return window.lesson(r.id,r.v,en).options[r.index];
  const o=chips(r.share);
  if(r.index){
    o.result=r.index===1?t("第二轮成交，实收 $4,500","Round two · $4,500"):t("谈判结束，双方收益 $0","No deal · $0");
    o.explanation=t("第一轮你给对方 "+money((10-r.share)*1000)+"，低于它的底线 $4,000。对方在最后一轮提出平分。","Your first offer of "+money((10-r.share)*1000)+" missed their $4,000 minimum. They countered with an even split.");
    o.lesson=r.index===1?t("你接受了平分。等了一轮，$5,000 只值 $4,500。第一轮若给对方 $4,000，你能多拿 $1,500。","After the delay, $5,000 is worth $4,500. Offering them $4,000 initially would have earned you $1,500 more."):t("你放弃了折损后的 $4,500。多争取一轮时，别忘了考虑谈崩的代价。","You gave up $4,500 after the discount. Account for the cost of walking away as well as the cost of waiting.");
  }
  return o;
}
