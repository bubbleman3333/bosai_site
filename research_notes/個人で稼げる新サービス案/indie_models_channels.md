# Indie / Solo-Founder Software: Business Models, Distribution Channels, Success Patterns (2024-2026)

Research method note: Research ran on 2026-11-30. WebFetch was blocked for several key hosts (bigideasdb.com, freemius.com, microconf.com could not be resolved in this sandbox), so every finding below comes from search-result snippets, not full-page reads. Most revenue figures are founder-reported, not audited. Where sources are vendors (Setapp, Freemius, ExtensionPay, TruStats, BigIdeasDB), this is flagged. Treat figures as directional.

## Q1. Revenue distributions and time-to-revenue: what share of indie products reach $1k / $10k MRR?

### Takeaway
The distribution is extremely skewed. Among indie SaaS that earn any revenue, the median is roughly $140-$500/month. Only about a quarter ever cross $1k MRR, and roughly 6-15% cross $10k MRR. About half of launched products earn nothing. Products that do reach $1k MRR typically take 6-18 months (median about 8 months).

### Cited Findings
- BigIdeasDB / TrustMRR dataset (2026), 3,787 bootstrapped SaaS with verified MRR: median $145/month. Only 23.6% ever cross $1,000 MRR. Average $4,298 MRR (pulled up by outliers). Only 6.1% clear $10K MRR. — [BigIdeasDB State of Indie SaaS Revenue 2026](https://bigideasdb.com/state-of-indie-saas-revenue-2026) (vendor dataset; snippet only)
- A separate BigIdeasDB article on the same TrustMRR data gives a median paying startup at $140/month. A third-party guide cites a $500/month median across 1,000 micro-SaaS products. These use different datasets and definitions. — [BigIdeasDB micro SaaS examples](https://bigideasdb.com/micro-saas-examples-2026); [Groundwork blog](https://groundworkblog.com/articles/economics-of-micro-saas-businesses)
- A ScrapingFish analysis of Stripe-verified products reportedly found 54% make exactly $0. A 2025 analysis of 1,000 micro-SaaS found about 70% of revenue-earning ones are under $1,000 MRR. — [Grey Journal: how much indie hackers make 2026](https://greyjournal.net/hustle/grow/how-much-do-indie-hackers-make-2026/); [BuildMVPFast](https://www.buildmvpfast.com/blog/saas-only-way-out-indie-hacker-dream-desperation-2026) (secondary)
- TruStats, a revenue-verification vendor, estimates about 40% under $1k MRR, 35% at $1k-5k, 15% at $5k-10k, and 8-10% above $10k. This is a survivorship-biased sample of founders who verify revenue, and it conflicts with the TrustMRR numbers above. — [Grey Journal](https://greyjournal.net/hustle/grow/how-much-do-indie-hackers-make-2026/)
- Another source says about 15% of micro-SaaS scale past $10K MRR. — [Grey Journal micro-SaaS ideas 2026](https://greyjournal.net/hustle/grow/micro-saas-ideas-solopreneurs-2026/)
- Time to $1k MRR: 28 Stripe-verified Indie Hackers products averaged 9 months, median 8 months. Top quartile took about 5 months, bottom quartile 12+ months. Another summary gives 6-18 months and says 70% never clear $1k. A collection of 67 founder stories averages 11 months (fastest 2 days). — [Startup Founder Stories: first $1K MRR](https://startupfounderstories.com/stories/milestone/first-1k-mrr); [Grey Journal](https://greyjournal.net/hustle/grow/how-much-do-indie-hackers-make-2026/)
- MicroConf State of Independent SaaS 2024 (about 700 founders, 41 countries): three-founder teams grew 2-3x faster. Requiring a credit card upfront correlated with higher growth, while no-card trials gave about 2x LTV. Enterprise and mid-market targets grew faster than consumer. Plans to raise outside funding fell from 30% (2022) to 23.5%. — [MicroConf on X](https://x.com/MicroConf/status/1811478998217634242); [Startups for the Rest of Us ep. 721](https://www.startupsfortherestofus.com/episodes/episode-721-7-key-takeaways-from-the-2024-state-of-independent-saas-report)
- Example of a hard path: Pat Walls (Starter Story) reported 10 paying customers ($290 MRR) on Pigeon (a Gmail CRM) in Feb 2020 and called reaching $1k MRR "harder than I anticipated" (older, 2020). — [Indie Hackers: Pigeon](https://www.indiehackers.com/product/pigeon-for-gmail/1-000-mrr-harder-than-i-anticipated--M0rRp7S3kQ8_Kb8z18d)
- Mobile/App Store: a 2026 guide estimates roughly 1% of indie developers reach $100K+ in annual App Store revenue. This is an unsourced estimate. — [How Much Do App Developers Make 2026](https://howtomakemoneyfromhome.online/apps/how-much-do-app-developers-make/)

### Inferences
- A realistic planning base rate for one product: about 50% chance of $0, about 25% chance of reaching $1k MRR, and about 5-10% chance of reaching $10k MRR. Founders who reach $10k usually do it through several attempts or a portfolio, not a first launch.
- Selling B2B (and to mid-market rather than consumers), charging from day one, and having 2-3 founders all shift the odds measurably, per MicroConf.
- Budget 6-18 months of runway or a side-project timeline for $1k MRR.

### Gaps
- Could not read the full MicroConf 2024/2025 PDF (host blocked), so there is no MicroConf revenue-band percentage breakdown here.
- No official Stripe Atlas or Paddle dataset on what share of indie products reach these thresholds was found.
- Per-format distributions (e.g., Chrome extensions vs SaaS vs Mac apps) came only as fragments. A BigIdeasDB extension subset (n=112, Sept 2026) treats $1k as the key benchmark, but its percentages were not visible.

## Q2. Which distribution channels work best, and what are their fee structures?

### Takeaway
Built-in marketplaces with buyer intent (Shopify App Store, WordPress.org, Chrome Web Store, Mac App Store/Setapp, Gumroad for templates) solve the cold-start problem that kills most indie products, and their fees are now low for small developers (Shopify 0% on the first $1M lifetime, Apple 15%). Product Hunt gives a short spike but few paying customers. SEO/programmatic SEO compounds but is slow. Distribution, not product, is the most-cited reason indie products fail.

### Cited Findings
**Fee structures**
- Shopify App Store (from Jan 1, 2025): 0% revenue share on the first $1M of lifetime gross app revenue (no longer resets annually), then 15%. Revenue earned before 2025 does not count. A 2.9% processing fee applies on all billing. There is a $19 one-time Partner registration. Developers with $20M+ prior-year app revenue or $100M+ company revenue pay 15% on everything. Associated accounts are aggregated. — [Shopify.dev revenue share](https://shopify.dev/docs/apps/launch/distribution/revenue-share); [Shopify changelog April 2025](https://shopify.dev/changelog/update-to-shopifys-app-developer-revenue-share)
- Apple App Store Small Business Program: 15% commission (versus a 30% standard rate) if the developer plus associated accounts earned at most $1M in net proceeds in the prior calendar year. Exceeding $1M switches future sales to the standard rate. — [Apple Developer: Small Business Program](https://developer.apple.com/app-store/small-business-program/)
- Setapp (Mac/iOS subscription bundle): 70% of membership revenue goes to developers, split by app usage. Referral can bring it up to 90%. Single-app distribution terms conflict across Setapp pages (85% for subscriptions vs 75% for one-time purchases). — [Setapp docs: membership revenue](https://docs.setapp.com/docs/setapp-membership-revenue); [Setapp developers](https://setapp.com/developers); [Setapp single-app revenue](https://docs.setapp.com/docs/single-app-distribution-revenue)
- Mac apps sell mostly outside the Mac App Store. Among multi-channel Mac developers, the Mac App Store is about 48% of revenue, and only about 20% of Mac developers rely on the App Store alone. — [State of Mac Apps: market](https://macapps.report/market)
- Chrome Web Store: Google retired Chrome Web Store Payments (which took 5%), so developers must use external billing (Stripe, ExtensionPay, etc.). — [BigIdeasDB: monetize a Chrome extension](https://bigideasdb.com/how-to-monetize-a-chrome-extension) (snippet)
- WordPress / Freemius: Freemius base take rate is 4.7% (2025), plus an optional 2.3% WordPress tier (7% total), plus gateway fees. Typical free-to-paid conversion for freemium plugins is 1-3%. Renewals run about 60-75% on well-maintained plugins, and average subscriptions are $8-25/month. — [Fungies: Freemius alternatives 2026](https://fungies.io/freemius-alternatives-wordpress-plugins-themes-2026/); [JakeInsight: WP plugin recurring revenue 2026](https://jakeinsight.com/side-income/2026-03-30-recurring-revenue-from-wordpress-plugin-developmen/); [Freemius pricing blog](https://freemius.com/blog/price-wordpress-plugin/)
- Freemium WordPress is slow: charging upfront with no free tier can break even in 3-6 months, while freemium typically needs 18-36 months and 10,000+ free users. — [Gatilab: Freemium economics](https://gatilab.com/economics-of-freemium/)
- Gumroad charges a flat 10% plus payment processing. Sellers on their own sites keep about 93-97%. — [Insightraider: Notion templates on Gumroad](https://insightraider.com/en/answers/how-much-can-you-make-selling-notion-templates-on-gumroad); [Gigmoneytips](https://gigmoneytips.com/best-platforms-selling-notion-templates/)
- AppSumo lifetime deals: AppSumo typically takes 30-40% of deal revenue, and most deals carry a 60-day refund window. — [Launchbuff: Is AppSumo worth it 2026](https://launchbuff.com/blog/is-appsumo-worth-it-saas-founders-2026); [BeforeYouBuys AppSumo review](https://beforeyoubuys.com/appsumo-review/)

**Channel effectiveness**
- Product Hunt: non-featured launches reportedly get about 70% less traffic (MySignature survey of 1,077 launches, via a marketing blog). Typical featured results are 1,000-5,000 visitors and 10-150 signups, versus 100-500 visitors and 1-15 signups when not featured. Only about 10% of launches get featured. Traffic is about zero by day 4. One launch produced 400+ signups and $237 revenue from a single customer. — [Awesome Directories PH guide 2025](https://awesome-directories.com/blog/product-hunt-launch-guide-2025-algorithm-changes/); [Shno PH statistics 2026](https://www.shno.co/marketing-statistics/product-hunt-launch-statistics); [DEV: do PH launches bring paying customers](https://dev.to/startupcafe/product-hunt-launches-look-impressive-but-do-they-bring-paying-customers-239l)
- Programmatic SEO / directories: one database can generate thousands of query-specific pages, letting a solo founder compete with content teams (e.g., Nomad List's city pages). No verified revenue was found for this model. — [Dirstarter: pSEO for directories](https://dirstarter.com/blog/programmatic-seo-directory-websites)
- Paid ads can work at small scale. One indie reached $6,772 MRR on $20/day Meta ads (self-reported). — [MRR Story](https://www.mrrstory.com/stories/this-indie-hacker-reached-6772-mrr-with-just-20day-meta-ads)
- Distribution as the bottleneck: several practitioner post-mortems found zero customers at launch despite a polished product. — [Indie Hackers: 0 paying customers, distribution was the problem](https://www.indiehackers.com/post/i-built-a-saas-that-got-0-paying-customers-at-launch-distribution-was-the-real-problem-all-along-4b4ff41e74)

### Inferences
- For a solo founder with no audience, the best-odds channels are marketplaces with in-store search and buyer intent: Shopify (merchants already pay for apps, with 0% fee to $1M), WordPress.org, Chrome Web Store, Setapp, Gumroad/Etsy for templates. Pair the marketplace with SEO.
- Product Hunt should be treated as a backlink and feedback event, not a revenue channel.
- Mac apps should sell direct (Paddle, Lemon Squeezy, Stripe) as well as through the App Store and Setapp. Direct is roughly half of revenue for multi-channel developers.
- Avoid freemium on WordPress unless you can wait 18+ months. Paid-from-day-one shortens time to revenue.

### Gaps
- Could not verify current Paddle, Lemon Squeezy, or Stripe fees (Paddle's 5% + $0.50 is widely cited but was not confirmed in this session).
- No 2025-2026 data was found on Figma Community plugin monetization, the Notion marketplace fee, or Slack/Atlassian marketplace fees (Atlassian is known to have revenue-share tiers but was not verified here).
- No hard data on cold outreach or Reddit/X conversion for indie products.
- Chrome Web Store user and extension counts were not retrieved.

## Q3. Examples of successful solo products by format with reported revenue

### Takeaway
Credible solo examples cluster at $2k-$30k MRR in "boring" niches. Examples include a Shopify invoicing app at about $31k MRR, Chrome extensions at $3-5 figures MRR, Mac utilities at $15-30k/month one-time sales, and screenshot APIs at $20k/month. Six-figure outliers exist mainly among portfolio builders. Nearly all figures are self-reported.

### Cited Findings
**Shopify apps**
- A one-founder B2B Shopify app for GST/VAT invoices and packing slips: about $31,000 MRR, about $28,200 monthly net profit, listed for sale at $950k (newsletter account). — [Substack: the $28,000/month boring Shopify plugin](https://anusharma2002.substack.com/p/the-28000month-boring-shopify-plugin)
- Kaching Appz (Erikas Mališauskas): a Shopify app portfolio at $100K+ MRR. An earlier app was scaled to $6.5k MRR and sold for $250k. A separate roundup claims about $1M/month (conflicting). — [Indie Hackers: $100k+ MRR Shopify app portfolio](https://www.indiehackers.com/post/getting-out-of-the-freelancing-game-by-building-a-100k-mrr-shopify-app-portfolio-qdReVAgLjz6EpW4OrJSI)
- A Shopify micro-SaaS reached $1k MRR in under 4 months (older, about 2021-22). — [Medium: zero to $1000 MRR Shopify app](https://malisauskas.medium.com/from-zero-to-1000-mrr-in-4-months-how-i-created-a-shopify-app-microsaas-b84cf72e24f5)
- Documented solo and two-person Shopify apps concentrate in the $2K-$20K MRR band. — [ADSX: how much Shopify app developers make 2026](https://adsx.com/blog/how-much-shopify-app-developers-make)

**Chrome extensions**
- Easy Folders (ChatGPT/Claude organizer extension): $3,700 MRR and $42k total revenue at 6 months post-launch. — [Indie Hackers: Easy Folders](https://www.indiehackers.com/product/easy-folders/6-months-post-launch-my-chrome-extension-has-hit-3-700-in-mrr-and-42-000-in-total-revenue--O3qs28VAnAkcJw0j--M)
- Superpower ChatGPT: a free extension built in 3 days grew into a 5-figure-MRR ecosystem, still run solo. — [Indie Hackers](https://www.indiehackers.com/post/building-a-free-chrome-extension-in-3-days-and-turning-it-into-a-5-figure-mrr-ecosystem-3rIbjigZxiFsrgqJjJYp)
- CSS Scan (Tony Dinh / Guilherme Rizzo-era product, one-time $69): reported at $2.1k then $3k per month (older figure). — [ExtensionPay: 8 Chrome extensions with impressive revenue](https://extensionpay.com/articles/browser-extensions-make-money) (vendor)
- The low end is common: one developer reports $22/month, another $31/month after 6 months of freemium. — [DEV: how much money I made developing Chrome extensions](https://dev.to/rickblyth/how-much-money-i-made-developing-chrome-extensions-2ecn); [DEV: real numbers freemium extension](https://dev.to/_350df62777eb55e1/real-numbers-freemium-chrome-extension-monetization-after-6-months-5hga)

**Mac / desktop apps**
- BoltAI (solo, native macOS, one-time license): about $15K/month average, 7,000 customers 18 months after launch. Another source says $15-30k/month during 2025, averaging about $25k. — [Small Start: indie dev case studies](https://small-start.com/en/topics/indie-dev/); [Steal What Works: Mac apps making money](https://stealwhatworks.com/blogs/news/mac-apps-making-real-money-now)
- Sensei (Cindori, Mac system utility, sold direct via Paddle): about $300K revenue as of 2021 (older). — [Small Start](https://small-start.com/en/topics/indie-dev/)
- CleanShot X: about $100K/year in 2019, before MacPaw/Setapp (old). — [Steal What Works](https://stealwhatworks.com/blogs/news/mac-apps-making-real-money-now)

**APIs / B2B tools / portfolios**
- ScreenshotOne (screenshot API, solo): about $20K/month by June 2025. A solo developer with 35 small tools hit $77K in one month. — [BuildMVPFast: 35 micro SaaS apps](https://www.buildmvpfast.com/blog/solo-developer-35-micro-saas-apps-77k-month-portfolio-2026)
- Carrd (one-page site builder, mostly solo): about $360K ARR (SaaS Club, April 2025; product name inferred from the snippet). Kitchen-appliance-repair CRM: $6,700 MRR, 89 customers at $75/month (Reddit, Q4 2025). Closet Tools (Poshmark automation): $38K MRR, solo. — [BuildMVPFast](https://www.buildmvpfast.com/blog/solo-developer-35-micro-saas-apps-77k-month-portfolio-2026); [MicroGaps: boring micro-SaaS ideas](https://www.microgaps.com/blog/boring-micro-saas-ideas-that-make-money)
- Solo-developer SaaS examples ranging $1K-$48K/month. — [BigIdeasDB: 20 solo developer SaaS examples](https://bigideasdb.com/solo-developer-saas-monthly-revenue-examples)

**Directories / SEO / templates**
- RankInPublic (Antonio Escudero): $17-20K MRR, mostly from a paid directory-submission service paired with free weekly tournaments (self-reported). — [MRR Story: SEO service $20K MRR](https://www.mrrstory.com/stories/how-a-simple-seo-service-hit-20k-mrr-with-zero-ads)
- Notion templates on Gumroad (Sept 2026 snapshot, 365 fixed-price templates, modeled revenue): median lifetime revenue under $520, top 10% above $7,560. Ultimate Brain ($129, Thomas Frank): about 15,093 sales, about $1.9M estimated. Easlo is estimated at $1M+/year (unsourced). — [Insightraider: Notion template earnings](https://insightraider.com/en/answers/how-much-can-you-make-selling-notion-templates-on-gumroad); [Decidenett Notion templates guide](https://decidenett.blogspot.com/2026/10/notion-templates-business-sell-guide.html)

### Inferences
- "Boring compliance/ops" niches inside an existing ecosystem (invoices for Shopify, Poshmark automation, trade CRMs) produce the most credible solo $5-30k MRR outcomes.
- Templates are winner-take-most: the median seller earns hobby money, and the top is driven by an existing audience (e.g., Thomas Frank's YouTube).
- Chrome extensions monetize best when attached to a high-frequency workflow (ChatGPT, Gmail, e-commerce sellers) and used as a funnel into a paid ecosystem.

### Gaps
- No verified current revenue was found for Nomad List / Pieter Levels' directories, Plausible, Senja, Bannerbear, or TypingMind in this session.
- No Figma plugin or Slack app solo revenue examples were found.
- Little 2025-2026 data on Mac utility revenue beyond BoltAI.

## Q4. Pricing patterns: one-time vs subscription, lifetime deals, what customers accept in 2026

### Takeaway
Subscription remains the default for SaaS, marketplace apps, and anything with ongoing server cost or support. One-time licenses still work well for local desktop/Mac utilities and extensions without server cost (BoltAI, CSS Scan, Sensei). Lifetime deals generate cash but carry buyer-trust and support-burden risks. Subscription fatigue is a real buyer-side force in the solopreneur segment.

### Cited Findings
- Successful one-time models: BoltAI (Mac, one-time license, $15-30k/month), CSS Scan ($69 one-time), Sensei (direct via Paddle). — [Small Start](https://small-start.com/en/topics/indie-dev/); [ExtensionPay](https://extensionpay.com/articles/browser-extensions-make-money)
- Lifetime deal risks: about 40% of AppSumo LTD products reportedly fade, pivot, or shut down within 3 years (unnamed "independent analyses"). Buyers get "lifetime access to the current plan," not future features. Some vendors switch LTD buyers to subscriptions, which produces angry reviews (e.g., a $349 one-time Shopify app converted to subscription). — [Techsilo24 AppSumo review 2026](https://techsilo24.com/appsumo-lifetime-deals-review-2026/); [F3FundIt: AppSumo costs and tradeoffs](https://f3fundit.com/appsumo-lifetime-deals-worth-it-or-revenue-killer/); [Shopify app reviews](https://apps.shopify.com/google-tag-manager-installer/reviews)
- AppSumo fits founders who need cash flow urgently and can absorb support load. It takes 30-40%. — [Launchbuff](https://launchbuff.com/blog/is-appsumo-worth-it-saas-founders-2026)
- Buyer side: subscription fatigue drives LTD demand among solopreneurs and freelancers, but reviewers note that subscriptions "align incentives" for business-critical tools. — [BeforeYouBuys](https://beforeyoubuys.com/appsumo-review/)
- Trial design (MicroConf 2024): card-required trials correlated with faster growth, while no-card trials yielded about 2x LTV, a trade-off. — [Startups for the Rest of Us ep. 721](https://www.startupsfortherestofus.com/episodes/episode-721-7-key-takeaways-from-the-2024-state-of-independent-saas-report)
- Price points seen: WordPress plugins $8-25/month. Trade CRM $75/month. Shopify apps typically tiered monthly plans billed via Shopify. Notion templates mostly under $50, with premium at about $129. — [JakeInsight](https://jakeinsight.com/side-income/2026-03-30-recurring-revenue-from-wordpress-plugin-developmen/); [MicroGaps](https://www.microgaps.com/blog/boring-micro-saas-ideas-that-make-money); [Insightraider](https://insightraider.com/en/answers/how-much-can-you-make-selling-notion-templates-on-gumroad)
- Freemius's 2025 State of Micro-SaaS emphasizes "adaptive pricing" (details not readable; host blocked). — [Freemius State of Micro-SaaS 2025](https://freemius.com/blog/state-of-micro-saas-2025/)

### Inferences
- Rule of thumb: if the product has ongoing marginal cost (servers, APIs, data refresh, support), charge a subscription. If it is a local utility, a one-time license plus paid major upgrades (or an optional update subscription) is accepted and can sell well on Mac.
- Use LTDs only as a time-boxed early cash or validation tactic with capped seats, not as the core model.
- B2B niches tolerate $30-100/month. Prosumer utilities sit at $5-15/month or $20-70 one-time.

### Gaps
- No rigorous 2025-2026 survey quantifying the subscription vs one-time split or customer price acceptance was found. The Paddle/ProfitWell pricing reports could not be accessed.

## Q5. Common failure reasons and cheap demand validation

### Takeaway
The dominant failure reasons are (1) no distribution plan, (2) overestimating how much customers care about the problem (a weak pain point), and (3) building for a buyer never spoken to. Cheap validation means about 20 customer conversations, a landing page with pricing, preorders or paid pilots, or a manual concierge version before writing code.

### Cited Findings
- An analysis of 30 failed micro-SaaS found founders usually understood the problem but overestimated how much customers cared. — [Indie Hackers: analyzed 30 failed micro SaaS](https://www.indiehackers.com/post/i-analyzed-30-failed-micro-saas-products-these-patterns-kept-repeating-a0aecfd9c4)
- One founder spent 4 months building and polishing and got zero signups at launch, concluding that distribution was the real problem. — [Indie Hackers](https://www.indiehackers.com/post/i-built-a-saas-that-got-0-paying-customers-at-launch-distribution-was-the-real-problem-all-along-4b4ff41e74)
- Products fail when they solve a problem the founder doesn't have, for a buyer they've never talked to. — [Indie Hackers: most SaaS fail for the same boring reason](https://www.indiehackers.com/post/most-saas-products-fail-for-the-same-boring-reason-8c3b1cd51b)
- Validation sequence: talk to about 20 target users, build a landing page, and code only after interest is shown ("code is step five"). One invoicing-tool landing page got 47 signups and 3 willing-to-pay beta testers in 2 days. — [Indie Hackers: validated my micro SaaS quickly](https://www.indiehackers.com/post/how-i-validated-my-micro-saas-idea-quickly-and-you-can-too-53decf45b9); [DEV: why micro-SaaS never hit $1,200 MRR](https://dev.to/mrclaw207/why-your-micro-saas-will-never-hit-1200-mrr-and-the-one-thing-you-forgot-to-do-first-13o0)
- Freemius suggests a willingness-to-pay test: go if at least 1 in 10 visitors click a price tier or a few preorders arrive. Alternatively run a manual concierge version or a paid pilot. — [Freemius: find a profitable SaaS niche](https://freemius.com/blog/find-profitable-niche-saas-ideas/)
- Counterpoint: over-validation is also a trap. — [Indie Hackers thread](https://www.indiehackers.com/post/i-analyzed-30-failed-micro-saas-products-these-patterns-kept-repeating-a0aecfd9c4)
- Paying-customer conversion from launch platforms is weak (PH: 400+ signups produced 1 paying customer), so signups are not validation. — [DEV](https://dev.to/startupcafe/product-hunt-launches-look-impressive-but-do-they-bring-paying-customers-239l)

### Inferences
- In marketplaces, validation can be done by reading competitor reviews (1-3 star complaints in the Shopify App Store or Chrome Web Store), checking install counts and pricing of incumbents, and searching keyword volume. This is nearly free and shows existing paid demand.
- Treat money (preorders, paid pilots, LTD seats) as the only strong validation signal. Email signups are weak.

### Gaps
- No quantitative study of validation-method effectiveness was found. The evidence is anecdotal.

## Q6. Concrete product ideas (non-AI or lightly-AI) viable for 1-3 people with low capital

### Takeaway
The best-evidenced patterns combine (a) a marketplace with buyer intent and low fees, (b) a boring operational, compliance, or data pain point, and (c) recurring pricing where there is ongoing value. The ideas below follow those patterns. They are inferences from the evidence above, not validated opportunities. Each needs the Q5 validation steps.

### Cited Findings
(Pattern evidence supporting the ideas)
- Boring compliance apps on Shopify reach about $31k MRR solo. — [Substack](https://anusharma2002.substack.com/p/the-28000month-boring-shopify-plugin)
- Shopify is 0% revenue share up to $1M lifetime. — [Shopify.dev](https://shopify.dev/docs/apps/launch/distribution/revenue-share)
- Niche vertical CRMs work at $75/month (appliance repair, $6.7k MRR). Marketplace-seller automation reaches $38K MRR (Closet Tools). — [MicroGaps](https://www.microgaps.com/blog/boring-micro-saas-ideas-that-make-money); [BuildMVPFast](https://www.buildmvpfast.com/blog/solo-developer-35-micro-saas-apps-77k-month-portfolio-2026)
- Developer utility APIs (ScreenshotOne $20K/month). — [BuildMVPFast](https://www.buildmvpfast.com/blog/solo-developer-35-micro-saas-apps-77k-month-portfolio-2026)
- Local-first Mac utilities sell one-time at $15-30k/month. — [Small Start](https://small-start.com/en/topics/indie-dev/)
- A gap noted by MicroGaps: a Shopify app-developer analytics/affiliate platform shut down, the replacements cost $138/month, and no $39 option exists. — [MicroGaps gap](https://www.microgaps.com/gaps/shopify-app-developer-analytics-affiliate-platform)
- Paid directory listings and submission services monetize directories (RankInPublic). — [MRR Story](https://www.mrrstory.com/stories/how-a-simple-seo-service-hit-20k-mrr-with-zero-ads)

### Inferences (idea list)
1. **Shopify app: localized invoice/receipt and tax-compliant documents for specific countries** (e.g., Japan's qualified-invoice system, EU e-invoicing mandates such as Germany's 2025+ B2B e-invoicing). Model: $9-49/month via Shopify billing. Proven by the $31k MRR GST/VAT invoicing app. Low capital. Note: the EU e-invoicing mandate timing is from general knowledge and was not verified in this session.
2. **Shopify app: B2B and wholesale ops micro-tools** (minimum order quantities, net-terms reminders, packing-slip customization for one niche such as food or cosmetics labeling). Model: tiered subscription. Validate by mining 1-3 star reviews of incumbents.
3. **Lightweight analytics and affiliate tracking for Shopify/Chrome developers** at about $39/month, filling the gap left by a shut-down platform (MicroGaps). Model: subscription. Audience: indie app developers reachable on X and Indie Hackers.
4. **Chrome extension for marketplace sellers** (Mercari, eBay, Etsy, Poshmark-style listing, relisting, price-tracking automation), following Closet Tools ($38K MRR). Model: $10-30/month with Stripe/ExtensionPay billing. Risk: platform ToS changes.
5. **Mac menu-bar utility, one-time license plus Setapp** (e.g., clipboard/snippet manager for a specific profession, display/window/audio-device switcher, local file-renaming/batch-metadata tool for photographers). Model: $19-49 one-time direct via Paddle, plus Setapp for recurring usage income (70% pool).
6. **Screenshot/PDF/OG-image rendering API or similar dev utility API** (HTML to PDF for invoices, website change detection). Model: usage-based subscription. Proven by ScreenshotOne at about $20K/month. Distribution through SEO on "X API" keywords and dev docs.
7. **Programmatic-SEO data directory in a niche with structured public data** (e.g., subsidies and grants by municipality, disaster-shelter and hazard data by address, coworking/visa rules by city in the Nomad List style). Monetize through paid listings, featured placement, a pro data export, or leads. Slow to build traffic, so plan 6-12 months.
8. **Vertical micro-CRM / job tracker for a trade** (appliance repair, piano tuners, pest control, small inspection firms). Proven at $75/month × 89 customers = $6.7k MRR. Distribution: cold email, trade associations, and Facebook groups.
9. **WordPress plugin, paid from day one** (no freemium), for a compliance need such as accessibility statements, cookie/consent for a specific jurisdiction, or structured data for a vertical. Model: $49-99/year via Freemius (about 7%). Upfront pricing breaks even in 3-6 months versus 18-36 months for freemium.
10. **Notion/Google Sheets template plus a light SaaS upsell for a niche profession** (e.g., small landlord bookkeeping, freelancer tax prep in a specific country). Templates are cheap to validate on Gumroad (10% fee) and can act as a funnel to a paid tool. Expect median template revenue to be low unless you have an audience.
11. **Uptime/status and SSL/domain-expiry monitor for agencies managing many client sites** (white-label reports). Model: $19-99/month per agency. Boring, recurring, cold-outreach friendly.
12. **Data product: a curated, regularly updated dataset/API** (e.g., public procurement tenders, building permits, or app-store app listings with change alerts) sold as alerts or CSV subscriptions to B2B buyers. Ongoing data refresh justifies a subscription.

### Gaps
- None of these ideas were demand-validated in this research. Search volume, competitor counts, and incumbent pricing for each need checking.
- Japan-specific market sizing (e.g., for idea 1 or 7) was out of scope and not researched here.
