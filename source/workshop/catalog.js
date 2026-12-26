const competitions = {
  GLEE: {
    target:"glee",
    name: ["GLEE", "GLEE"], subtitle: ["经济博弈", "Economic games"], color: "#00675b",
    project:"glee-economic-games", rules:"https://glee-competition.com/docs",
    about: ["研究人在信息不全时怎样出价、分配收益和判断消息。比赛中，智能体只能根据自己能看到的信息决定下一步。", "Explore offers, bargaining and persuasion under incomplete information. An agent decides what to do using only what its own role can see."],
    steps: ["先选一个角色，记下愿意接受的底线。再读比赛规则，把每轮能看到的信息和能做的动作写进策略，用不同对手测试。报名与提交以当届公告为准。","Choose a role and record your limit. Read the rules, turn the observations and available actions into a policy, then test it with different opponents. Check the relevant edition for submissions."],
    action:["打开 GLEE 对战大厅","Open GLEE arena"]
  },
  SCML: {
    target:"scml",
    name: ["SCML", "SCML"], subtitle: ["供应链管理","Supply chain management"], color: "#2b5ca2",
    project:"scml-supply-chain-agents",rules:"https://anac.cs.brown.edu/scml",
    about: ["你经营一家工厂，同时向几家供应商采购。单独看每份合同都划算，合在一起却可能超过产能。", "Manage a factory with several suppliers. Individually attractive contracts can exceed your capacity when accepted together."],
    steps: ["先在 OneShot 里练习分配数量，再到 Standard 里考虑交期和库存。参加比赛时，在 ANAC 组队，用对应赛道的模板实现策略，本地测试后提交并查看排名。", "Start with quantity decisions in OneShot, then consider delivery and inventory in Standard. Form an ANAC team, implement a policy with the track template, test locally and submit it to the tournament."],
    action:["打开 SCML 模拟器","Open SCML"],
    localNote:["需在本机启动 SCML，模拟器内可选双人开房。","Start the SCML server on this device to access room play."]
  },
  ANL: {
    target:"anl",
    action:["打开 ANL","Open ANL"],name: ["ANL","ANL"], subtitle: ["自动谈判","Automated negotiation"], color:"#684996",
    project:"anl-automated-negotiation",rules:"https://anac.cs.brown.edu/anl",
    about:["一份合同同时包含多项条件。你要从对方的回应猜它更在乎什么，也要考虑自己的报价透露了多少偏好。","A deal has several terms. Read the other side’s preferences from their responses, and consider what your own offers reveal."],
    steps:["用两项条件练习交换让步。参赛时先查看当届规则，在 ANAC 组队，用谈判模板实现出价、接受和对手建模，再测试并提交。","Practice trading off two terms. Check the current rules, form an ANAC team, and implement bidding, acceptance and opponent modelling in the negotiating agent. Test and submit."],
  },
  LAB: {
    target:"glee",
    name:["实验室原创","Lab originals"],subtitle:["交易与运筹","Trading and optimization"],color:"#a15027",
    about:["「收盘之前」要在五轮内替客户买齐 5,000 股。在 AEL Frontier OR 里，先去群岛寻宝，通关后为 AI 研究员 Nori 设计研究方法。","Fill an order for 5,000 shares in five rounds in Before the Bell. In AEL Frontier OR, complete the island treasure hunt, then design a research method for Nori, your AI researcher."],
    steps:["每一步都能选一条提示或自己写。换个游戏，看看 Nori 能否用你的方法独立找到新策略。交易游戏另有独立排行榜。","At each step, choose a prompt or write your own. Switch games to see whether Nori can use your method to discover a new strategy independently. Before the Bell has its own leaderboard."],
    action:["打开原对战大厅","Open original arena"]
  }
};
// For a standalone new competition or game, set url on its catalogue entry.
// The group supplies a default service in targets.js. A game can override target,
// or set enabled:false to pause its real entry without removing its practice.
// Only opt into practice when scenarios.js contains a lesson for the id.
const games = [
  {id:"moonbay",art:"moonbay",group:"GLEE",topic:"Moonbay Market",featured:true,
    name:["月湾集市","Moonbay Market"],label:["逛集市","Visit market"],
    hint:["在摊位间练议价、分配和说服","Bargain, split a prize and persuade"],
    question:["今天能谈成几笔生意？","How many deals can you make?"],
    keys:"月湾 集市 闯关 买卖 出价 卡通 moonbay market"},
  {id:"bakery",art:"bakery",group:"SCML",topic:"Saltwind Bakery",featured:true,
    name:["海盐面包房","Saltwind Bakery"],label:["进入面包房","Open bakery"],
    hint:["选船买面粉，和阿橘一起烤面包","Buy flour by boat and bake bread"],
    question:["该从哪艘船买面粉？","Which boat should you buy from?"],
    keys:"面包店 海湾 烘焙 采购 供应链 海盐 面包房 阿橘 码头 saltwind bakery harbor flour"},
  {id:"frontier",art:"frontier",group:"LAB",topic:"AI Research",featured:true,
    target:"frontier",name:["AEL Frontier OR","AEL Frontier OR"],label:["开始寻宝","Start the hunt"],
    hint:["寻宝通关后，分步设计 AI 研究方法","Find treasure, then design AI experiments"],
    question:["每一步选提示或自己写。换个游戏，Nori 能独立找到新策略吗？","Choose a prompt or write your own at each step. Can Nori find a strategy for a new game on its own?"],
    keys:"AEL FrontierOR 群岛 寻宝 研究方法 提示 泛化 星糖 运筹 路径 实验 Nori Gemini treasure islands prompts AI operations research"},
  {id:"car",practice:true,mode:"negotiation",shortName:["议价","Negotiation"],group:"GLEE",topic:"Negotiation",name:["双边议价","Negotiation"],question:["不知道卖家的底价，怎么开价？","What if the seller’s limit is hidden?"],keys:"买卖 汽车 二手车 报价 价格 成本 IAB buyer price"},
  {id:"split",practice:true,mode:"bargaining",group:"GLEE",topic:"Bargaining",name:["分奖金","Bargaining"],question:["为了多分一点，值得再等一轮吗？","Is a larger share worth the delay?"],keys:"分配 分钱 分蛋糕 时间 折损 IAB prize split"},
  {id:"trust",practice:true,mode:"persuasion",group:"GLEE",topic:"Persuasion",name:["说服","Persuasion"],question:["只有卖家知道质量，你信几分？","Can you trust a seller’s advice?"],keys:"信息 质量 信任 电脑 IAB 信号 signal trust laptop"},
  {id:"factory",practice:true,unifiedQuery:{factory:"1"},label:["进入工厂","Run a factory"],hint:["可单人练习或双人开房","Solo or two-player room"],
    localLabel:["打开本机模拟器","Local simulator"],localHint:["需先在这台电脑启动 SCML","Start SCML on this computer first"],
    group:"SCML",topic:"Supply Chain",name:["工厂模拟器","Factory Lab"],question:["三家同时报价，该接哪几单？","Which offers can your factory take?"],keys:"工厂经营 工厂模拟器 供应链 采购 产能 订单 数量 双人 NegMAS OneShot Standard factory"},
  {id:"deal",practice:true,practiceHint:["本页提供多议题谈判练习","Try a multi-issue deal here"],group:"ANL",topic:"Automated Negotiation",name:["多议题谈判","Negotiating terms"],question:["愿意等几天，换一个更低的价？","Would you trade time for a lower price?"],keys:"自动谈判 交期 权衡 偏好 合同 tradeoff delivery"},
  {id:"bell",practice:true,mode:"bell",group:"LAB",topic:"Before the Bell",name:["收盘之前","Before the Bell"],question:["离收盘还剩两轮，买入还是挂单？","Buy now or post an order?"],keys:"交易 股票 市场 交易台 股市 委托 市场 收盘前 trading market"}
];
