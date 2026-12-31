// Train reading notes — one entry per CS1 timetable session (syllabus code).
// Josh's rules (Dec 2026): very short, ONE idea per page, picture first,
// understanding over memorising. No coin or courtroom analogies.
//
// Each note is shown one page at a time (Next / Back). Page types:
//   {h, fig, body}            a picture (figures.js) then 2–4 short lines
//   {h, steps:[...], fig}     a worked example, revealed one step at a time
//   {h, body, another:true}   "Explained another way" — add when Josh flags a topic
// Bodies use **bold**, "- " bullets and plain Unicode maths (no LaTeX, so notes
// read properly offline). R code needing a dollar sign writes it as \$.
// sub = the syllabus.js subtopic id ("Practise these cards" drills it).
// check = 3 questions, shown one at a time at the end AND added to the
// flashcard deck so they come back with spaced repetition.
const READINGS = [
  {
    code:'1.1', sub:'data-aims', mins:4, paper:'CS1A',
    title:'Purpose of data analysis',
    intro:'Three ideas: which aim, the people side of data, and the stages.',
    sections:[
      {h:'Which aim is it?', fig:'aims', body:String.raw`Look for the **clue word** in the question.
- **"genuinely"**, **"significant"**, **"evidence"** → **inferential**. You'd test it.`},
      {h:'Data about people', fig:'people', body:String.raw`Quality and computing power are only half the answer. Always add:
- **Privacy** and **consent**
- **Regulation** (GDPR)
- **Fairness**: a credit score can stand in for a protected characteristic`},
      {h:'Worked example: spot the aim', steps:[
        String.raw`"Average claim last year was £2,100." Clue: it **summarises** what happened → **descriptive**.`,
        String.raw`"Has claim frequency **genuinely** risen?" Clue: is it **real**, not just chance? → **inferential**.`,
        String.raw`"How many claims next winter?" Clue: **the future** → **predictive**.`,
      ], fig:'aims'},
      {h:'The stages loop', fig:'stages', body:String.raw`- **Cleaning** takes the most time.
- **Communicate** comes before **monitor**.
- It's a loop: you go back when you need to.`},
    ],
    trap:'"Is there evidence that…" is inferential, even when it sounds like a description.',
    check:[
      {q:'An insurer asks whether claim frequency has genuinely increased. Which aim is this?', a:'Inferential. "Genuinely" means: is the change more than random variation? You would test it.'},
      {q:'Give four concerns when using a large data set about customers.', a:'Any four of: data quality, computing capacity, privacy, consent, regulation (GDPR), fairness or discrimination.'},
      {q:'Which stage usually takes longest? Does monitor come before or after communicate?', a:'Cleaning takes longest. Monitor comes after communicate.'},
    ],
  },
  {
    code:'1.2.1', sub:'data-explore', mins:5, paper:'CS1B',
    title:'Exploratory data analysis (EDA) in R',
    intro:'Your first look at the data: shape, centre, spread, odd values.',
    sections:[
      {h:'Which plot when', fig:'plots', body:String.raw`Pick the plot from the question:
- one variable → **histogram**
- groups → **boxplot**
- two variables → **scatterplot**`},
      {h:'Reading a boxplot', fig:'boxplot', body:String.raw`- Thick line = **median** (not the mean).
- Fence = **Q3 + 1.5 × IQR**.
- The whisker stops at the **last point inside** the fence.`},
      {h:'Worked example: the fence', steps:[
        String.raw`Claims data: **Q1 = 30**, **Q3 = 58**. Largest values: 90, 96, 104.`,
        String.raw`IQR = 58 − 30 = **28**`,
        String.raw`Fence = Q3 + 1.5 × IQR = 58 + 42 = **100**`,
        String.raw`104 is past 100 → **outlier**. 96 is inside → the whisker ends at **96**.`,
      ], fig:'boxplot'},
      {h:'Skew in one picture', fig:'skew', body:String.raw`A long tail of big values drags the **mean** past the **median**.
- mean > median → **right (positive) skew**, like claim sizes.`},
      {h:'"y against x"', fig:'axes', body:String.raw`The **first** variable goes **up the side**.
- R takes **x first**: «plot(mtcars\$wt, mtcars\$mpg)»
- Labels go inside: «plot(x, y, main = "…", xlab = "…", ylab = "…")»`},
      {h:'Worked example: read summary()', steps:[
        String.raw`«summary(mtcars\$hp)» prints: Min 52, 1st Qu. 96.5, Median 123, Mean 146.7, 3rd Qu. 180, Max 335`,
        String.raw`Mean 146.7 > median 123 → **right skew**.`,
        String.raw`IQR = 180 − 96.5 = **83.5**. Fence = 180 + 1.5 × 83.5 = **305.25**.`,
        String.raw`Max 335 is past 305 → **outlier** (the Maserati). «boxplot(mtcars\$hp)» shows it as a dot.`,
      ], fig:'boxplot'},
      {h:'Your R toolkit', body:String.raw`- «str(df)»: column names and types (use after read.csv)
- «summary(x)»: min, quartiles, median, mean, max
- «df\$cyl <- as.factor(df\$cyl)»: make a category
- «mean(x, na.rm = TRUE)»: skip missing values`},
    ],
    trap:'«var()» and «sd()» in R divide by n − 1. Use the same by hand unless told otherwise.',
    check:[
      {q:'Mean claim 2,400, median 1,100. What shape is the data?', a:'Right (positive) skew. A few very large claims pull the mean above the median.'},
      {q:'Q1 = 12, Q3 = 20. Where is the upper fence?', a:'IQR = 8. Fence = 20 + 1.5 × 8 = 32.'},
      {q:'Which function shows every column\'s name and type?', a:'«str(df)».'},
    ],
  },
  {
    code:'1.2.2', sub:'data-corr', mins:6, paper:'CS1A + B',
    title:'Correlation',
    intro:'How strongly two variables move together. Always between −1 and +1.',
    sections:[
      {h:'Describe what you see', fig:'forms', body:String.raw`Give all three:
- **direction** (up or down)
- **strength** (tight or loose)
- **form** (straight or curved)`},
      {h:'Three ways to measure it', fig:'corrTypes', body:String.raw`- **Pearson**: how close to a straight line
- **Spearman**: Pearson on the **ranks**
- **Kendall**: pairs that agree minus pairs that disagree`},
      {h:'Worked example: r by hand', steps:[
        String.raw`Given Σx, Σy, Σx², Σy², Σxy and n. Work out the three S's **first**.`,
        String.raw`Sxx = Σx² − (Σx)² ÷ n = **60**`,
        String.raw`Syy = Σy² − (Σy)² ÷ n = **60**`,
        String.raw`Sxy = Σxy − (Σx × Σy) ÷ n = **30**`,
        String.raw`r = Sxy ÷ √(Sxx × Syy) = 30 ÷ √3600 = **0.5**. Sxy stays **outside** the root.`,
        String.raw`Check: r is between −1 and 1. If |r| > 1, look for a slip in Sxy.`,
      ]},
      {h:'Is it significant?', fig:'tdist', body:String.raw`"Significant" = test it. For H₀: ρ = 0:
- t = r√(n − 2) ÷ √(1 − r²), on n − 2 degrees of freedom
- **Past** the critical value → **reject H₀**`},
      {h:'Worked example: the test', steps:[
        String.raw`n = 27, r = 0.4. Test H₀: ρ = 0 against H₁: ρ ≠ 0 at 5%.`,
        String.raw`t = 0.4 × √25 ÷ √(1 − 0.16) = 2 ÷ 0.917 = **2.18**`,
        String.raw`Critical value: t on 25 df, 2.5% in each tail = **2.060**`,
        String.raw`2.18 is past 2.060 → **reject H₀**.`,
        String.raw`Say it like this: "There is sufficient evidence **at the 5% significance level** of a correlation."`,
      ], fig:'tdist'},
      {h:'Wording that keeps marks', fig:'wording', body:String.raw`- "at the 5% **significance level**" (not "confidence")
- Not rejected → "**insufficient evidence** of a correlation". Never "no correlation".
- p-value = chance of data this extreme **if H₀ is true**`},
      {h:'The R you need', body:String.raw`- «cor(x, y, method = "spearman")»
- «cor.test(x, y)»: two-tailed by default
- One-tailed: «alternative = "greater"» or «"less"»
- R's Kendall is **tau-b**: it adjusts for ties`},
    ],
    trap:'r = 0 only means no STRAIGHT-LINE link. And correlation never proves causation.',
    check:[
      {q:'A curve that always rises, with one big outlier. Best measure?', a:'Spearman or Kendall: the link is steady but not straight, and ranks resist the outlier.'},
      {q:'p = 0.062. Reject H₀ at 5%?', a:'No. 0.062 > 0.050, so insufficient evidence. Line up 3 decimal places before comparing.'},
      {q:'How do you test H₀: ρ = 0.5?', a:"Fisher's z transformation. The t-test only works for ρ = 0."},
    ],
  },
  {
    code:'1.2.3', sub:'data-pca', mins:6, paper:'CS1A + B',
    title:'Principal component analysis (PCA)',
    intro:'Turn many overlapping variables into a few new ones that keep most of the information.',
    sections:[
      {h:'The picture', fig:'pca', body:String.raw`- **PC1** points along the **most spread**.
- **PC2** takes what's left, at right angles.
- Keep the first few, drop the rest.`},
      {h:'Eigenvalue = variance', fig:'eigen', body:String.raw`Each component's **eigenvalue** is its **variance**.
- R gives standard deviations: **eigenvalue = sdev²**
- Square sdev. **Never** square-root an eigenvalue.`},
      {h:'How many to keep?', fig:'scree', body:String.raw`- Keep what's before the **elbow**
- or enough for **80–90%** of the variance
- or (scaled data) eigenvalue **above 1**`},
      {h:'Worked example: proportions', steps:[
        String.raw`prcomp gives sdev = 1.6, 1.0, 0.6.`,
        String.raw`Square them: eigenvalues = **2.56, 1.00, 0.36**`,
        String.raw`Total = 2.56 + 1.00 + 0.36 = **3.92**`,
        String.raw`PC1 = 2.56 ÷ 3.92 = **65.3%**. PC2 = **25.5%**. PC3 = **9.2%**.`,
      ]},
      {h:'Naming a component', fig:'loadings', body:String.raw`Look at **size and sign**.
- hp, wt, disp positive; mpg negative
- So PC1 = "**size and power** against economy"
- Always give the name **and why**`},
      {h:'Scale first', fig:'scale', body:String.raw`Different units? Use «prcomp(df, scale. = TRUE)».
- Unscaled, the biggest-variance variable wins. In mtcars, disp alone takes about **93%** of PC1.`},
      {h:'The R you need', body:String.raw`- «pca <- prcomp(df, scale. = TRUE)»
- «summary(pca)»: proportions
- «pca\$sdev^2»: eigenvalues
- «pca\$rotation»: loadings
- «screeplot(pca, type = "lines")»`},
    ],
    trap:'pca\\$sdev is a standard deviation. Square it to get the eigenvalue.',
    check:[
      {q:'Eigenvalues 2.6, 0.9, 0.3, 0.2. What proportion does PC1 explain?', a:'2.6 ÷ 4.0 = 0.650, so 65%.'},
      {q:'Why scale before PCA?', a:'Otherwise the variable with the biggest variance dominates PC1 just because of its units.'},
      {q:'prcomp gives sdev = 2, 1, 1. Should you square-root or square these before finding proportions?', a:'Square them: eigenvalues 4, 1, 1. Total 6, so PC1 explains 4 ÷ 6 = 67%.'},
    ],
  },
  {
    code:'2.1.1', sub:'rv-dist', mins:5, paper:'CS1A',
    title:'Discrete distributions',
    intro:'Counts: 0, 1, 2, 3… Pick the distribution from what is being counted.',
    sections:[
      {h:'Which one when', fig:'discrete', body:String.raw`Ask: **what am I counting?**
- successes in a fixed number of tries → **binomial**
- events in a period (claims a month) → **Poisson**
- tries until the first success → **geometric**`},
      {h:'Mean and variance', body:String.raw`- Binomial(n, p): mean **np**, variance **np(1 − p)**
- Poisson(λ): mean **λ**, variance **λ** (the same)
- Geometric(p): mean **1 ÷ p**
- Negative binomial(k, p): tries to the **k-th** success, mean **k ÷ p**
- Gamma(n) = (n − 1)! for whole numbers`},
      {h:'Worked example: k-th success', steps:[
        String.raw`Each call makes a sale with p = 0.2. Find P(3rd sale on the 10th call).`,
        String.raw`The 10th call **must** be a sale. So pick the other **2** sales from the first **9** calls.`,
        String.raw`P = (9 choose 2) × 0.2³ × 0.8⁷ = 36 × 0.008 × 0.2097 = **0.0604**`,
        String.raw`Mean calls to the 3rd sale = 3 ÷ 0.2 = **15**. The Tables count failures: 12 failures + 3 sales = 15.`,
      ]},
      {h:'Worked example: binomial', steps:[
        String.raw`10 policies, each claims with p = 0.2. Find P(exactly 2 claims).`,
        String.raw`P(X = 2) = (10 choose 2) × 0.2² × 0.8⁸`,
        String.raw`= 45 × 0.04 × 0.1678 = **0.302**`,
        String.raw`In R: «dbinom(2, 10, 0.2)» gives **0.302**. d = exactly this value.`,
      ]},
      {h:'Worked example: Poisson', steps:[
        String.raw`Claims arrive at λ = 3 a month. Find P(at most 1 claim).`,
        String.raw`P(X = 0) = e⁻³ = **0.0498**`,
        String.raw`P(X = 1) = e⁻³ × 3 = **0.1494**`,
        String.raw`P(X ≤ 1) = 0.0498 + 0.1494 = **0.199**`,
        String.raw`In R: «ppois(1, 3)» gives **0.199**. p = up to and including.`,
      ]},
      {h:'The R pattern', body:String.raw`Letter + name. Same pattern for every distribution.
- «dbinom(x, n, p)»: P(X = x)
- «pbinom(x, n, p)»: P(X ≤ x)
- «dpois(x, λ)», «ppois(x, λ)»
- P(X ≥ 3) = 1 − P(X ≤ 2): «1 - ppois(2, λ)»`},
    ],
    trap:'Geometric in the Tables counts TRIES (1, 2, 3…). R\'s dgeom counts FAILURES first (0, 1, 2…). Check which one the question means.',
    check:[
      {q:'Number of claims from a portfolio in one year. Which distribution?', a:'Poisson: a count of events in a fixed period.'},
      {q:'X ~ Binomial(20, 0.1). Mean and variance?', a:'Mean = 20 × 0.1 = 2. Variance = 2 × 0.9 = 1.8.'},
      {q:'X ~ Poisson(2). P(X = 0)?', a:'e⁻² = 0.135. In R: «dpois(0, 2)».'},
    ],
  },
  {
    code:'2.1.2–2.1.3', sub:'rv-dist', mins:6, paper:'CS1A + B',
    title:'Continuous distributions (and d p q r in R)',
    intro:'Amounts and times: claim sizes, waiting times. Areas under a curve give probabilities.',
    sections:[
      {h:'Three shapes to know', fig:'continuous', body:String.raw`- **Normal**: symmetric, bell-shaped
- **Exponential**: waiting time until the next event
- **Lognormal, Pareto** (and Weibull): long right tail, so good for **big claims**`},
      {h:'Exponential: waiting times', body:String.raw`T ~ Exp(λ): λ events per unit time.
- Mean wait = **1 ÷ λ**
- P(T > t) = **e^(−λt)**
- **Memoryless**: having waited already doesn't change the wait still to come.
- Gamma(α, λ) = the wait for α events.`},
      {h:'d, p, q, r in R', fig:'dpqr', body:String.raw`Put a letter in front of the name:
- **p** = area to the left: P(X ≤ x)
- **q** = the opposite: the x for a given area
- **d** = height of the curve
- **r** = random values (simulation)`},
      {h:'Worked example: exponential', steps:[
        String.raw`Claims arrive at λ = 0.5 an hour. Find P(wait more than 3 hours).`,
        String.raw`P(T > 3) = e^(−0.5 × 3) = e^(−1.5) = **0.223**`,
        String.raw`In R: «1 - pexp(3, 0.5)» = **0.223**`,
        String.raw`Same thing: «pexp(3, 0.5, lower.tail = FALSE)»`,
      ]},
      {h:'Worked example: normal', steps:[
        String.raw`Claims X ~ N(500, 100²). Find P(X > 650).`,
        String.raw`z = (650 − 500) ÷ 100 = **1.5**`,
        String.raw`P(Z > 1.5) = 1 − 0.93319 = **0.0668**`,
        String.raw`In R: «pnorm(650, 500, 100, lower.tail = FALSE)» = **0.0668**`,
        String.raw`95th percentile: «qnorm(0.95, 500, 100)» = 500 + 1.645 × 100 = **664.5**`,
      ]},
      {h:'R gotchas', body:String.raw`- «pnorm» takes the **standard deviation**, not the variance
- Gamma: «pgamma(x, shape = α, rate = λ)». Name the arguments.
- Lognormal: «plnorm(x, μ, σ)» uses μ and σ of **log X**`},
    ],
    trap:'N(500, 100²) means variance 10,000. R wants the sd: 100, not 10000.',
    check:[
      {q:'T ~ Exp(0.2). What is the mean waiting time?', a:'1 ÷ 0.2 = 5.'},
      {q:'What does «qnorm(0.975)» give, and why?', a:'1.96. q turns an area into an x: 97.5% of the standard normal lies below 1.96.'},
      {q:'Which distributions suit large claim sizes, and why?', a:'Pareto, lognormal or Weibull: they have long right tails, so very large values are possible.'},
    ],
  },
  {
    code:'2.1.4', sub:'rv-dist', mins:4, paper:'CS1A',
    title:'Poisson process',
    intro:'Events at random times, such as claims arriving. Two views of the same thing: counts and gaps.',
    sections:[
      {h:'The picture', fig:'poisproc', body:String.raw`Rate **λ** events per unit time.
- Count in time t ~ **Poisson(λt)**
- Gap between events ~ **Exp(λ)**, all independent`},
      {h:'The rules', body:String.raw`- Counts in **separate** time slots are independent.
- Two independent processes add: rates **λ₁ + λ₂**.
- Change λ to the **same time unit** as the question first.`},
      {h:'Worked example: no claims', steps:[
        String.raw`Claims arrive at λ = 4 a day. Find P(no claims in 6 hours).`,
        String.raw`6 hours = **0.25** days, so λt = 4 × 0.25 = **1**`,
        String.raw`Counts view: P(N = 0) = e⁻¹ = **0.368**`,
        String.raw`Gaps view: P(first gap > 0.25) = e^(−4 × 0.25) = **0.368**. Same answer.`,
      ], fig:'poisproc'},
      {h:'Worked example: exactly 2', steps:[
        String.raw`Same process. Find P(exactly 2 claims in half a day).`,
        String.raw`λt = 4 × 0.5 = **2**`,
        String.raw`P(N = 2) = e⁻² × 2² ÷ 2! = 0.1353 × 2 = **0.271**`,
        String.raw`In R: «dpois(2, 4 * 0.5)» = **0.271**`,
      ]},
    ],
    trap:'Rate per day, question per hour? Convert λ before you use it.',
    check:[
      {q:'Events at 3 an hour. What is the mean gap between events?', a:'1 ÷ 3 hour = 20 minutes.'},
      {q:'λ = 2 an hour. P(no events in an hour)?', a:'e⁻² = 0.135.'},
      {q:'Two independent processes at rates 2 and 3 a day. Rate of all events together?', a:'5 a day. Independent Poisson processes add.'},
    ],
  },
  {
    code:'2.1.5–2.1.6', sub:'rv-dist', mins:5, paper:'CS1A + B',
    title:'Simulation',
    intro:'When the maths is hard, make lots of random values and look at them.',
    sections:[
      {h:'Monte Carlo in one line', body:String.raw`Simulate many values, then **average** them.
- The average estimates the true mean.
- More simulations → a more accurate estimate.`},
      {h:'Inverse transform', fig:'inverse', body:String.raw`- Pick a random **u** between 0 and 1.
- Go across to the CDF and down: **x = F⁻¹(u)**.
- Solve F(x) = u for x.`},
      {h:'Worked example: exponential', steps:[
        String.raw`X ~ Exp(0.5), so F(x) = 1 − e^(−0.5x). You get u = 0.7.`,
        String.raw`Solve 1 − e^(−0.5x) = 0.7 → e^(−0.5x) = 0.3`,
        String.raw`x = −ln(0.3) ÷ 0.5 = 1.204 ÷ 0.5 = **2.408**`,
        String.raw`In R the same idea: «qexp(0.7, rate = 0.5)» = **2.408**`,
      ], fig:'inverse'},
      {h:'Worked example: discrete', steps:[
        String.raw`P(X = 0) = 0.5, P(X = 1) = 0.3, P(X = 2) = 0.2. You get u = 0.62.`,
        String.raw`Running totals F: 0.5, **0.8**, 1.0`,
        String.raw`Take the **first** x where F(x) ≥ u: 0.8 ≥ 0.62 → **x = 1**`,
      ]},
      {h:'The R you need', body:String.raw`- «set.seed(1)»: same random numbers every run
- «runif(5)»: 5 values between 0 and 1
- «rexp(1000, rate = 0.5)», «rnorm(1000, mean, sd)», «rpois(1000, λ)»
- «mean(x)»: the Monte Carlo estimate`},
    ],
    trap:'Without set.seed your answer changes every run. rnorm takes the sd, not the variance.',
    check:[
      {q:'X ~ Exp(2) and u = 0.4. Simulate x.', a:'x = −ln(1 − 0.4) ÷ 2 = 0.511 ÷ 2 = 0.255.'},
      {q:'F = 0.2, 0.7, 1.0 at x = 0, 1, 2. u = 0.75. Which x?', a:'x = 2: the first F that is at least 0.75 is 1.0.'},
      {q:'Why use «set.seed()»?', a:'So the same random numbers come out each run, and your results can be checked.'},
    ],
  },
  {
    code:'2.2', sub:'rv-joint', mins:5, paper:'CS1A',
    title:'Joint distributions',
    intro:'Two random variables at once. One table holds everything.',
    sections:[
      {h:'The joint table', fig:'joint', body:String.raw`Each cell = P(X = x **and** Y = y). All cells add to 1.
- **Marginal**: add across a row or down a column.
- **Conditional**: cell ÷ its row (or column) total.`},
      {h:'Independent?', body:String.raw`Independent only if **every** cell = row total × column total.
- Here: P(0, 0) = 0.1 but 0.4 × 0.3 = 0.12.
- One cell fails → **not independent**.`},
      {h:'Worked example: covariance', steps:[
        String.raw`Use the table. Cov(X, Y) = E[XY] − E[X]E[Y].`,
        String.raw`E[X] = 0 × 0.4 + 1 × 0.6 = **0.6**`,
        String.raw`E[Y] = 0 × 0.3 + 1 × 0.5 + 2 × 0.2 = **0.9**`,
        String.raw`E[XY]: only cells with x and y both non-zero count. 1 × 1 × 0.3 + 1 × 2 × 0.1 = **0.5**`,
        String.raw`Cov = 0.5 − 0.6 × 0.9 = **−0.04**`,
      ], fig:'joint'},
      {h:'Rules to know', body:String.raw`- Var(X + Y) = Var X + Var Y + **2Cov(X, Y)**
- Var(X − Y) = Var X + Var Y − **2Cov(X, Y)**
- Corr = Cov ÷ (sd X × sd Y)
- Independent → Cov = 0. But Cov = 0 does **not** prove independence.`},
      {h:'Continuous version', body:String.raw`Same ideas, **integrate** instead of adding.
- Marginal: f(x) = ∫ f(x, y) dy
- Independent if f(x, y) = f(x) × f(y)`},
    ],
    trap:'Covariance 0 only rules out a straight-line link. The variables can still depend on each other.',
    check:[
      {q:'From the table, find P(Y = 1 | X = 1).', a:'0.3 ÷ 0.6 = 0.5.'},
      {q:'Write Var(X − Y) in terms of Var X, Var Y and Cov.', a:'Var X + Var Y − 2Cov(X, Y).'},
      {q:'Cov(X, Y) = 0. Are X and Y independent?', a:'Not necessarily. Independence needs every joint probability to equal the product of the marginals.'},
    ],
  },
  {
    code:'2.3', sub:'rv-condexp', mins:5, paper:'CS1A',
    title:'Conditional expectation',
    intro:'The average of Y once you know X. Then average those averages.',
    sections:[
      {h:'E[Y | X]', body:String.raw`Take the row for X = x, turn it into probabilities, then find the mean.
- E[Y | X = x] is a **number**.
- E[Y | X] is a **random variable**: it depends on X.`},
      {h:'Worked example: from the table', steps:[
        String.raw`Same table as 2.2. Row X = 0: 0.1, 0.2, 0.1, total 0.4.`,
        String.raw`Divide by 0.4: 0.25, 0.5, 0.25. E[Y | X = 0] = 0.5 + 2 × 0.25 = **1.0**`,
        String.raw`Row X = 1: 0.2, 0.3, 0.1, total 0.6 → 1/3, 1/2, 1/6. E[Y | X = 1] = 0.5 + 2/6 = **0.833**`,
        String.raw`Average them: E[Y] = 0.4 × 1.0 + 0.6 × 0.833 = **0.9**. Same as 2.2.`,
      ], fig:'joint'},
      {h:'Average of the averages', body:String.raw`**E[Y] = E[ E[Y | X] ]**
- Find the mean in each group.
- Weight each by how likely the group is.`},
      {h:'Variance in two parts', fig:'totalvar', body:String.raw`**Var(Y) = E[Var(Y | X)] + Var(E[Y | X])**
- first part: spread **within** each group
- second part: spread **between** the group means`},
      {h:'Worked example: total claims', steps:[
        String.raw`Number of claims N ~ Poisson(10). Each claim: mean 100, sd 50. Total S.`,
        String.raw`E[S] = E[N] × E[X] = 10 × 100 = **1,000**`,
        String.raw`Var(S) = E[N]Var(X) + Var(N)E[X]² = 10 × 2,500 + 10 × 10,000`,
        String.raw`= **125,000**. Poisson: Var(N) = E[N] = 10.`,
      ]},
    ],
    trap:'In the variance formula, E[X]² means (mean)², not E[X²].',
    check:[
      {q:'E[Y | X = 0] = 2 with P(X = 0) = 0.3, and E[Y | X = 1] = 5 with P(X = 1) = 0.7. Find E[Y].', a:'0.3 × 2 + 0.7 × 5 = 4.1.'},
      {q:'Name the two parts of Var(Y) = E[Var(Y | X)] + Var(E[Y | X]).', a:'Spread within the groups, plus spread between the group means.'},
      {q:'Is E[Y | X] a number or a random variable?', a:'A random variable: its value depends on X. E[Y | X = x] is a number.'},
    ],
  },
  {
    code:'2.4', sub:'rv-gf', mins:5, paper:'CS1A',
    title:'Generating functions',
    intro:'One function that holds every moment. Differentiate it to get them out.',
    sections:[
      {h:'The machine', fig:'mgf', body:String.raw`- **MGF**: M(t) = E[e^(tX)]
- **PGF** (counts only): G(s) = E[s^X]
- Differentiate, then put **t = 0** (MGF) or **s = 1** (PGF).`},
      {h:'Getting the moments', body:String.raw`- E[X] = **M′(0)**, E[X²] = **M″(0)**
- Var(X) = M″(0) − M′(0)²
- PGF: E[X] = **G′(1)**
- CGF: C(t) = ln M(t). C′(0) = mean, C″(0) = **variance** directly.`},
      {h:'Worked example: exponential', steps:[
        String.raw`X ~ Exp(λ): M(t) = λ ÷ (λ − t), for t < λ.`,
        String.raw`M′(t) = λ ÷ (λ − t)². Put t = 0: E[X] = **1 ÷ λ**`,
        String.raw`M″(t) = 2λ ÷ (λ − t)³. Put t = 0: E[X²] = **2 ÷ λ²**`,
        String.raw`Var(X) = 2/λ² − 1/λ² = **1 ÷ λ²**`,
      ], fig:'mgf'},
      {h:'Sums: multiply', body:String.raw`X and Y **independent** → M of (X + Y) = M_X(t) × M_Y(t).
- Then match the answer to a known MGF.
- Each MGF belongs to **one** distribution only.`},
      {h:'Worked example: adding Poissons', steps:[
        String.raw`X ~ Poisson(2), Y ~ Poisson(3), independent. What is X + Y?`,
        String.raw`Poisson(λ) MGF: exp(λ(e^t − 1))`,
        String.raw`Multiply: exp(2(e^t − 1)) × exp(3(e^t − 1)) = exp(**5**(e^t − 1))`,
        String.raw`That is the Poisson(5) MGF, so X + Y ~ **Poisson(5)**.`,
      ]},
    ],
    trap:'MGF: put t = 0. PGF: put s = 1. Mixing them up gives nonsense.',
    check:[
      {q:'M′(0) = 4 and M″(0) = 20. Find the variance.', a:'20 − 4² = 4.'},
      {q:'Poisson PGF is G(s) = e^(λ(s − 1)). Find E[X].', a:'G′(s) = λe^(λ(s − 1)). Put s = 1: λ.'},
      {q:'X₁ … Xₙ independent Exp(λ). MGF of the sum, and its distribution?', a:'(λ ÷ (λ − t))ⁿ, which is the Gamma(n, λ) MGF.'},
    ],
  },
  {
    code:'2.5', sub:'rv-clt', mins:5, paper:'CS1A + B',
    title:'Central limit theorem',
    intro:'Add up enough independent values and the total looks normal, whatever you started with.',
    sections:[
      {h:'The picture', fig:'clt', body:String.raw`Start skewed. Average more values each time.
- By n ≈ 30 the averages are **bell-shaped**.`},
      {h:'The rule', body:String.raw`n independent values, each with mean μ and variance σ²:
- Sum ≈ **N(nμ, nσ²)**
- Mean X̄ ≈ **N(μ, σ² ÷ n)**
- Works for any shape with a finite variance, once n is large.`},
      {h:'Worked example: total claims', steps:[
        String.raw`100 claims, each mean 500, sd 200. Find P(total > 53,000).`,
        String.raw`Mean of total = 100 × 500 = **50,000**`,
        String.raw`Variance = 100 × 200² = 4,000,000, so sd = **2,000**. Add variances, not sds.`,
        String.raw`z = (53,000 − 50,000) ÷ 2,000 = **1.5**`,
        String.raw`P(Z > 1.5) = 1 − 0.93319 = **0.0668**`,
      ]},
      {h:'Discrete? Add a half', body:String.raw`Normal for a **count** (binomial, Poisson): use a **continuity correction**.
- P(X ≤ 25) → use 25.5
- P(X < 25) = P(X ≤ 24) → use 24.5
- Binomial ≈ N(np, np(1 − p)). Poisson ≈ N(λ, λ).`},
      {h:'Worked example: binomial', steps:[
        String.raw`X ~ Binomial(100, 0.3). Approximate P(X ≤ 25).`,
        String.raw`Mean = 30, variance = 100 × 0.3 × 0.7 = **21**`,
        String.raw`Continuity correction: use **25.5**`,
        String.raw`z = (25.5 − 30) ÷ √21 = −4.5 ÷ 4.583 = **−0.98**`,
        String.raw`P(Z ≤ −0.98) = 1 − 0.83646 = **0.164**`,
      ]},
      {h:'See it in R', body:String.raw`- «means <- replicate(1000, mean(rexp(30, rate = 1)))»
- «hist(means)»: a bell shape, centred at 1
- «sd(means)»: close to 1 ÷ √30 = 0.18`},
    ],
    trap:'The sd of a sum is √n × σ, not n × σ. Add variances, then square-root.',
    check:[
      {q:'25 values, each sd 10. What is the sd of their mean X̄?', a:'10 ÷ √25 = 2.'},
      {q:'When do you use a continuity correction?', a:'When a normal (continuous) approximates a count (discrete), such as binomial or Poisson. Move the boundary by 0.5.'},
      {q:'What does «replicate(1000, mean(rexp(30, 1)))» do?', a:'Simulates 1,000 sample means, each from 30 exponential values, so you can see the CLT.'},
    ],
  },
  {
    code:'2.6', sub:'rv-sampling', mins:6, paper:'CS1A',
    title:'Sampling distributions',
    intro:'Your sample gives X̄ and S². These say how much they jump around, for a normal population.',
    sections:[
      {h:'Which distribution', fig:'sampling', body:String.raw`Ask: **what am I looking at, and do I know σ?**
- Use **S** in place of σ → swap normal for **t**.`},
      {h:'The four results', body:String.raw`Normal population, sample of n:
- X̄ ~ N(μ, σ² ÷ n)
- (n − 1)S² ÷ σ² ~ **χ²(n − 1)**
- (X̄ − μ) ÷ (S ÷ √n) ~ **t(n − 1)**
- X̄ and S² are **independent**`},
      {h:'Why t, not normal?', body:String.raw`S is only an estimate of σ. That adds extra uncertainty.
- So t has **fatter tails** than the normal.
- As n grows, S gets closer to σ and t → normal.`},
      {h:'Worked example: χ² for S²', steps:[
        String.raw`Normal population, σ² = 4, n = 10. Find P(S² > 7.52).`,
        String.raw`(n − 1)S² ÷ σ² = 9 × 7.52 ÷ 4 = **16.92**, on 9 df`,
        String.raw`Tables, χ² with 9 df, column headed **5%** (the upper tail) = 16.92`,
        String.raw`So P(S² > 7.52) = **0.05**`,
      ]},
      {h:'Worked example: t for X̄', steps:[
        String.raw`n = 16, x̄ = 53, s = 8. Is this unusual if μ = 50?`,
        String.raw`t = (53 − 50) ÷ (8 ÷ √16) = 3 ÷ 2 = **1.5**, on 15 df`,
        String.raw`t tables, 15 df, upper 5% point = **1.753**`,
        String.raw`1.5 is not past 1.753 → **not unusual** at the 5% level.`,
      ]},
      {h:'Two variances: F', body:String.raw`Two normal samples with the same σ²:
- S₁² ÷ S₂² ~ **F(n₁ − 1, n₂ − 1)**
- Lower points: F(a, b) lower = 1 ÷ F(b, a) upper. Swap the df.`},
    ],
    trap:'Degrees of freedom are n − 1, not n. And the χ² table heading is the upper-tail area.',
    check:[
      {q:'Normal sample of n = 5. What is the distribution of 4S² ÷ σ²?', a:'χ² with 4 degrees of freedom.'},
      {q:'Why does the t distribution have fatter tails than the normal?', a:'Because S estimates σ, which adds extra uncertainty.'},
      {q:'S₁² from 11 values, S₂² from 8, same σ². Distribution of S₁² ÷ S₂²?', a:'F(10, 7).'},
    ],
  },
];

// Each note's check questions also become flashcards (retrieval practice that
// comes back with spaced repetition). Tagged "Check:" so they're easy to spot.
const _plain=t=>t.replace(/[«»]/g,'');
READINGS.forEach(r=>r.check.forEach(c=>CARDS.push({module:'CS1A',sub:r.sub,color:'#2E9C8E',topic:'Check: '+r.title,q:_plain(c.q),a:_plain(c.a)})));
