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
      {q:'Suppose PC2 loads heavily on qsec (+) and hp (−). How might you name it?', a:'Something like "slow and low-powered vs quick": high PC2 = long quarter-mile time, low hp. Give the name and the signs that justify it.'},
    ],
  },
];

// Each note's check questions also become flashcards (retrieval practice that
// comes back with spaced repetition). Tagged "Check:" so they're easy to spot.
const _plain=t=>t.replace(/[«»]/g,'');
READINGS.forEach(r=>r.check.forEach(c=>CARDS.push({module:'CS1A',sub:r.sub,color:'#2E9C8E',topic:'Check: '+r.title,q:_plain(c.q),a:_plain(c.a)})));
