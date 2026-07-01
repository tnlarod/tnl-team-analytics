Build a production-ready web application called “Team Analytics” (working title).

OVERVIEW

Team Analytics is a data-driven League of Legends platform designed specifically for competitive teams. While platforms like OP.GG, U.GG, and League of Graphs focus on individual player performance, Team Analytics focuses on analyzing a team’s performance as a five-player unit.

The platform should automatically collect match data using Riot Games APIs and create a permanent database of statistics whenever the same five-player roster plays together.

The goal is to help amateur, collegiate, semi-professional, and professional teams improve through advanced analytics, scouting, and draft assistance.

CORE VALUE PROPOSITION

The platform answers questions such as:

What champions does our team consistently win with?
What champions does our team consistently lose against?
What team compositions perform best for us?
What side do we perform better on (Blue Side vs Red Side)?
Which player/champion combinations create the highest win rates?
What draft strategies increase our chances of winning?
What game states are causing us to lose games?
What opponents should we ban against based on historical results?
TEAM CREATION

Users can create teams.

Each team contains:

Team Name
Team Logo
Region
League
Five Starter Players
Optional Substitutes
Coach Accounts
Analyst Accounts
Each player is connected to their Riot ID.

The application continuously monitors Riot APIs and automatically imports matches.

MATCH TRACKING

Track:

Ranked Flex Games
Tournament Realm Matches
Custom Tournament Games
Clash Games
Scrimmages
Normal Draft Games
The system should automatically detect when the registered five-player roster is playing together.

When all five members participate in the same match, the match is added to the team’s analytics database.

DASHBOARD

Create a professional esports dashboard.

Overview Section:

Total Games
Win Rate
Blue Side Win Rate
Red Side Win Rate
Average Game Length
First Blood Rate
First Dragon Rate
First Herald Rate
First Baron Rate
Gold Difference @15
Gold Difference @20
Kill Difference @15
Kill Difference @20
Visualize everything through charts, graphs, heatmaps, and trend lines.

TEAM CHAMPION ANALYTICS

Track:

Most Played Champions
Highest Win Rate Champions
Lowest Win Rate Champions
Champions Frequently Banned Against Team
Champions Team Performs Poorly Against
Champions Team Performs Well Against
Every champion display should include:

Champion Splash Art
Champion Icon
Champion Name
Pick Rate
Win Rate
Ban Rate
COMPOSITION ANALYTICS

Track:

Team Compositions
Draft Archetypes
Engage Comps
Poke Comps
Split Push Comps
Teamfight Comps
Scaling Comps
Early Game Comps
Determine:

Composition Win Rates
Composition Strengths
Composition Weaknesses
Automatically categorize compositions using champion classes.

DRAFT ASSISTANT

This is the flagship feature.

Create a live drafting tool.

Users can input:

Allied Picks
Allied Bans
Enemy Picks
Enemy Bans
The system evaluates:

Historical team data
Champion synergy
Team composition data
Team win rates
Opponent counters
Output:

Suggested Picks
Suggested Bans
Expected Win Probability
Draft Grade
Synergy Score
Counter Score
Provide explanations:

“Historically your team wins 68% of games when Orianna is paired with Wukong.”

“Your team has a 34% win rate against Jinx compositions.”

“Picking Rell increases teamfight success rate by 18%.”

PLAYER SYNERGY ANALYTICS

Track:

Jungle Mid Synergy
Jungle Support Synergy
ADC Support Synergy
Top Jungle Synergy
Metrics:

Win Rate
Gold Lead
Objective Control
Kill Participation
Roam Success Rate
TEAM IDENTITY REPORT

Automatically determine:

Aggressive Team
Scaling Team
Objective Focused Team
Teamfight Focused Team
Pick Composition Team
Early Game Team
Generate scouting reports.

Example:

“Your team wins 72% of games when ahead at 15 minutes but only 21% when behind.”

“Your team prioritizes dragons significantly more than average.”

SCOUTING TOOL

Allow teams to search opponents.

Show:

Most Played Champions
Comfort Picks
Ban Priorities
Side Preferences
Draft Tendencies
Weak Matchups
Objective Preferences
Generate downloadable scouting reports.

AI COACHING INSIGHTS

Create an AI analysis engine.

Examples:

“You struggle against hard engage compositions.”
“Your blue side drafts perform significantly better.”
“You have not won against Aurora in your last 12 games.”
“Your highest-performing draft includes Wukong, Orianna, Kai’Sa, Rakan, and Renekton.”
VISUAL DESIGN

Design should feel premium and inspired by League of Legends esports.

Requirements:

Riot-style visual language
Champion splash art throughout interface
Champion icons beside every champion name
Gold, blue, and dark-themed color palette
Modern esports dashboard design
Interactive charts
Professional analyst-grade UI
Reference inspiration:

OP.GG
U.GG
League of Graphs
Oracle’s Elixir
Gol.gg
Mobalytics
Riot Esports
TECHNICAL REQUIREMENTS

Frontend:

Next.js
React
TypeScript
Tailwind CSS
shadcn/ui
Backend:

Node.js
PostgreSQL
Prisma ORM
Data:

Riot API Integration
Automatic Match Polling
Background Workers
Scheduled Data Updates
Analytics:

Advanced statistical engine
Team-level data aggregation
Predictive win probability models
Architecture:

Scalable for thousands of teams
Real-time updates
API-first design
Production-ready deployment
GOAL

Build the definitive analytics platform for competitive League of Legends teams, functioning as the industry’s primary coaching, scouting, drafting, and performance analysis tool.