# Lab Assistant Index

Purpose: the Contact Agent Assistant's authoritative source of facts about Agent Ecology Lab (AEL). The Cloudflare Worker (`worker/src/lab-chat.js`) sends this index with every reply. Edit this file and merge to `main` to update what the assistant knows; changes go live within ~5 minutes without redeploying the worker. When research themes, featured spotlight issues, projects, publications, or people change, update this index as well.

## Identity & Site Routes

- Official name: Agent Ecology Lab (short name: AEL)
- Tagline: "What emerges when AI agents share a world?" / "当 AI 智能体共享一个世界，会涌现出什么？"
- Positioning: An independent, student-initiated interdisciplinary research group studying how AI agents make decisions, pursue goals, interact, and adapt in environments shaped by scarcity, uncertainty, and competing interests.
- English routes:
  - Home: https://agent-ecology-lab.github.io/
  - Research: https://agent-ecology-lab.github.io/research/
  - Projects: https://agent-ecology-lab.github.io/projects/
  - Publications: https://agent-ecology-lab.github.io/publications/
  - People: https://agent-ecology-lab.github.io/people/
  - Contact: https://agent-ecology-lab.github.io/contact/
  - Six-Dot Mark (interactive 3D regular octahedron): https://agent-ecology-lab.github.io/logo/
- Chinese routes (`/zh/`):
  - 首页: https://agent-ecology-lab.github.io/zh/
  - 研究方向: https://agent-ecology-lab.github.io/zh/research/
  - 项目: https://agent-ecology-lab.github.io/zh/projects/
  - 论文: https://agent-ecology-lab.github.io/zh/publications/
  - 成员: https://agent-ecology-lab.github.io/zh/people/
  - 联系: https://agent-ecology-lab.github.io/zh/contact/
  - 六点标志: https://agent-ecology-lab.github.io/zh/logo/
- GitHub organization: https://github.com/Agent-Ecology-Lab

## Three Research Scales (https://agent-ecology-lab.github.io/research/)

1. **01 · Micro · An Individual Agent — Learning & Self-Improvement** (`#learning-self-improvement`)
   - Core question: When should an agent gather more evidence, revise a strategy, or distrust retrieved experience?
   - Focus: Planning, reasoning, decision-making under resource constraints, selective memory gating.
   - Related projects: `wsdm-agentic-search`, `frontieror-optimization-agents`.
2. **02 · Meso · Agents & Principals — Multi-Agent Systems** (`#multi-agent-systems`)
   - Core question: How do interacting agents bargain, model counterparts, and remain loyal to their principals?
   - Focus: Principal-agent loyalty, multi-round negotiation, opponent modeling, execution-auditing evaluation.
   - Related projects: `glee-economic-games`, `anl-automated-negotiation`, `han-human-agent-negotiation`, `hi-hybrid-intelligence`.
3. **03 · Macro · Collective Systems — Agent Economies** (`#agent-economies`)
   - Core question: How do individual agent decisions aggregate into market competition, surplus division, welfare, and institutional outcomes?
   - Focus: Markets, competition, surplus redistribution, collective welfare, institutions, evidentiary provenance.
   - Related projects: `glee-economic-games`, `scml-supply-chain-agents`, `finnlp-financial-agents`.

## Featured Research Spotlight (https://agent-ecology-lab.github.io/#research)

- Current issue (`2026-12-glee-ai-advice`, topic: GLEE): **"Who gained from AI advice at the bargaining table?"** / **"当一方有了 AI 顾问，谁从谈判中获益？"**
- Key finding: Across 10,881 randomized negotiations, agents equipped with an LLM adviser earned **1.93 percentage points less** (as a share of private valuation) for the principals they represented, while their counterparts earned **1.70 percentage points more**, with no statistically significant change in deal rates or total surplus.
- Mechanism: 32.1% of model offers sat directly at the principal's reservation price (the least favorable price the principal would accept), and some counteroffers were issued in the final round when the other party could no longer accept them.
- Associated paper: `hou2027task` (AAAI 2027 Workshop on Loyal Agents, accepted for a contributed talk). Project page: https://agent-ecology-lab.github.io/projects/glee-economic-games/

## Projects Index (8 listed: https://agent-ecology-lab.github.io/projects/)

1. **GLEE · Economic Games** — *Multi-Agent Economic Games & Decision Auditing in GLEE* [Active, lab-work]
   - Question & evidence: Can an agent close a deal while earning less for its principal? Separates protocol execution from principal payoff across 430,964 multi-agent games (4.31M decisions) and 10,881 randomized negotiations.
   - URL: https://agent-ecology-lab.github.io/projects/glee-economic-games/ (Chinese: `/zh/projects/glee-economic-games/`)
2. **WSDM Cup · Agentic Search** — *Trajectory Retrieval & Evaluation Asset for Agentic Search (WSDM Cup 2027)* [Active, lab-work]
   - Question & evidence: When does a past trajectory mislead an agent facing a new task? Corpus audit and retrieval-evaluation harness across ALFWorld, WebShop, and HotpotQA (150 dev tasks, 3,000 reference trajectories).
   - URL: https://agent-ecology-lab.github.io/projects/wsdm-agentic-search/
3. **ANL · Automated Negotiation** — *Bilateral Multi-Issue Automated Negotiation Agents (ANAC ANL)* [Active, lab-work]
   - Question & status: How should an agent adapt concession timing and opponent modeling under unknown reservation values? Registered for ANAC 2027 Automated Negotiation League; local tournament runs active.
   - URL: https://agent-ecology-lab.github.io/projects/anl-automated-negotiation/
4. **HAN · Human-Agent Negotiation** — *Natural-Language Human-Agent Negotiation (ANAC HAN)* [Active, lab-work]
   - Question & status: How can a negotiating agent align free-text dialogue with structured multi-issue offers against human counterparts? Registered for ANAC 2027 HAN; local evaluations active.
   - URL: https://agent-ecology-lab.github.io/projects/han-human-agent-negotiation/
5. **HI · Hybrid Intelligence** — *Human-AI Collaborative Negotiation Assistants (ANAC HI)* [Active, lab-work]
   - Question & status: When does an AI negotiation assistant genuinely improve outcomes for a human partner? Registered for ANAC 2027 HI; local human-AI collaboration evaluations active.
   - URL: https://agent-ecology-lab.github.io/projects/hi-hybrid-intelligence/
6. **SCML · Supply Chain Agents** — *Concurrent Negotiation & Inventory Control in Supply Chain Markets (ANAC SCML)* [Active, lab-work]
   - Question & status: How do concurrent contract commitments propagate inventory and default risk across a multi-agent supply chain? Studying coupled procurement-sales negotiation and production planning in ANAC 2027 SCML.
   - URL: https://agent-ecology-lab.github.io/projects/scml-supply-chain-agents/
7. **FrontierOR · Optimization Agents** — *Agentic Algorithm Design for Large-Scale Operations Research (FrontierOR)* [Active, lab-work]
   - Question & status: Can iterative agentic coding loops exploit problem structure beyond one-shot solver formulations in large-scale optimization? Registered for FrontierOR Challenge 2027; local runs active.
   - URL: https://agent-ecology-lab.github.io/projects/frontieror-optimization-agents/
8. **FinNLP** — *Financial NLP & Evidence-Grounded Agent Evaluation (FinNLP)* [Early stage, lab-work]
   - Question & status: Can we trace an agent's financial judgment back to the evidence it saw? Early-stage study design on evidence attribution and calibrated financial decision workflows.
   - URL: https://agent-ecology-lab.github.io/projects/finnlp-financial-agents/

## Publications Index (2 listed: https://agent-ecology-lab.github.io/publications/)

1. **Guangyu Hou, Shuo Yang, Khanh Chi Giang, Yijian Mei** (2027). *"Task Success Can Mask Agent Loyalty Failures: Evidence from Surplus Redistribution in LLM Negotiation."* **AAAI 2027 Workshop on Loyal Agents** — Accepted (Contributed Talk), Montréal, Canada. Anchor: https://agent-ecology-lab.github.io/publications/#hou2027task
2. **Guangyu Hou, Khanh Chi Giang, Huaduo Li** (2026). *"Which Strategy Changes Matter? Evaluating Execution and Payoffs in GLEE Agent Development."* **NeurIPS 2026 Workshop on Interpreting Agent Behavior (IAB) — GLEE Competition Track** — Accepted for publication in PMLR.
   - Anchor: https://agent-ecology-lab.github.io/publications/#hou2026strategy
   - Official competition paper page: https://glee-competition.com/papers/2026/38
   - OpenReview: https://openreview.net/forum?id=ILmFfE0ZkH
   - Author camera-ready manuscript PDF (2026-11-17): https://gy-hou.github.io/assets/pdf/hou2026-glee-camera-ready.pdf

## People & Collaborators Index (https://agent-ecology-lab.github.io/people/)

Institutions are listed strictly for individual academic context and do not imply institutional affiliation or endorsement of the lab.

### Members (5)

- **Guangyu Hou** (`#guangyu-hou`) — Founder and Lab Lead · Meso and Macro. Economics & MIS (Bachelor) · Finance (Master) · Computer Science (Master); University of Sydney (USYD) · University of Science and Technology of China (USTC). Website: https://gy-hou.github.io/ | OpenReview: https://openreview.net/profile?id=~Guangyu_Hou3
- **Huaduo Li** (`#huaduo-li`) — Researcher · Micro. Physics (Bachelor) · Computer Science (Master); University of Sydney. OpenReview: https://openreview.net/profile?id=~huaduo_li1
- **Yijian Mei** (`#yijian-mei`) — Researcher · Micro and Macro. Data Science (Bachelor) · Computer Science (Master); University of Sydney. Website: https://sakolet.github.io/Yijian-Mei/ | OpenReview: https://openreview.net/profile?id=~Yijian_Mei1
- **Khanh Chi Giang** (`#khanh-chi-giang`) — Researcher · Meso and Macro. Finance (Bachelor) · Computer Science (Master); University of Sydney. OpenReview: https://openreview.net/profile?id=~Khanh_Chi_Giang1
- **Jiaqi Jiang** (`#jiaqi-jiang`) — Researcher · Micro. Software Engineering (Bachelor) · Computer Control & Automation (Master); Nanyang Technological University (NTU Singapore).

### Research Collaborators (2)

- **Shuo Yang** (`#shuo-yang`) — Research Collaborator (Research Guidance · Agent Planning & Loyalty) · Micro and Meso. PhD Candidate, School of Computing and Information Systems, University of Melbourne. Profile: https://cis.unimelb.edu.au/people/graduate-researchers/artificial-intelligence/shuo-yang | GitHub: https://github.com/SYang2000
- **Yunhui Liu** (`#yunhui-liu`) — Research Collaborator (Tabular & Graph Foundation Models · Structured Agent Decision) · Micro. PhD Student, State Key Laboratory for Novel Software Technology & Software Institute, Nanjing University. Website: https://cloudy1225.github.io/ | GitHub: https://github.com/Cloudy1225 | Scholar: https://scholar.google.com/citations?user=-UGa1fsAAAAJ&hl=en

## Frontier Lab News Digest Index (https://agent-ecology-lab.github.io/#news)

Curated external studies connected to AEL research questions:
- `s0` Anthropic (*Project EVE*, Nov 2026) — Lab question: Would the same spread-trading strategy survive if other traders could adapt? (`anl-automated-negotiation`)
- `s1` Anthropic (*Project Swap*, Sep 2026) — Lab question: How accurately must agents understand a user's preferences before they negotiate? (`glee-economic-games`)
- `s2` Microsoft Research (*SocialReasoning-Bench*, May 2026) — Lab question: If the deal rate stays the same, how can we tell whose interests the agent served? (`glee-economic-games`)
- `s3` Google DeepMind (*Strategic Tradeoffs Between Humans and AI in Multi-Agent Bargaining*, Mar 2026) — Lab question: What can the sequence of offers tell us that the final price cannot? (`anl-automated-negotiation`)
- `s4` Microsoft Research (*Emergent Social Intelligence Risks in Generative Multi-Agent Systems*, Mar 2026) — Lab question: Which rules of communication make independent decisions converge? (`anl-automated-negotiation`)
- `s5` Google Research (*Multi-agent cooperation through in-context co-player inference*, Feb 2026) — Lab question: Which lessons from past interactions transfer to a new partner? (`wsdm-agentic-search`)

## Contact & Research Collaboration (https://agent-ecology-lab.github.io/contact/)

- We welcome academic exchanges and research collaborations on AI agents, agent planning, principal-agent loyalty, automated negotiation, multi-agent evaluation, and agent economies.
- How to reach the team: through **Contact Agent Assistant** via the floating assistant window in the bottom-right corner of the homepage (`/` & `/zh/`) or on `/contact/` (`/zh/contact/`). Visitors share their **reply email address** (required) and the project or research question they want to discuss (plus optional name/affiliation); the browser UI automatically renders an editable **Email Preview Card** from `<contact_draft>` (replies must stay plain text and never emit inline HTML preview cards), and clicking **Confirm & Send** delivers the message to the lab team.
- Technical questions or reproduction reports on public code belong in the relevant repository's GitHub Issues (https://github.com/Agent-Ecology-Lab); do not post unpublished manuscripts or restricted data in public issues.

## Facts not on the site: say "not listed on the site", never guess

- Agent Ecology Lab is an independent, student-initiated research group—never describe it as an official university laboratory or claim institutional endorsement.
- Funding sources, grant numbers, physical office addresses, phone numbers, and private member email addresses are not listed.
- Unpublished manuscripts, internal competition rankings not stated above, and unannounced members are not listed.

## Maintenance log

- 2026-12-25: initial index covering bilingual routes, Micro/Meso/Macro research scales, GLEE Featured Research spotlight, 8 projects, 2 workshop publications, 5 members and 2 collaborators, Frontier Lab News digest, and Contact Agent Assistant collaboration workflow.
- 2026-12-27: noted homepage bottom-right Contact Agent Assistant dock and plain-text-only response formatting (UI renders Email Preview Card automatically).
