// Train reading notes — one entry per CS1 timetable session (syllabus code).
// Keep them short: plain English first, then the detail, then one trap and a
// few check-yourself questions. Bodies use **bold**, "- " bullets and plain Unicode maths (no LaTeX,
// so notes still read properly offline if MathJax hasn't been cached).
// R code that needs a dollar sign must write it as \$ (e.g. pca\$sdev).
// A section with another:true is shown as "Explained another way": use it when
// Josh flags a topic he's unsure of, to re-explain it more simply.
// sub = the syllabus.js subtopic id, so "Practise these cards" can drill it.
const READINGS = [
  {
    code:'1.1', sub:'data-aims', mins:5, paper:'CS1A',
    title:'Purpose of data analysis: your weak spots',
    intro:'A recap of the three things you slipped on in session 1.1. Read this before the Topic 1 checkpoint.',
    sections:[
      {h:'1. Which aim is it?', body:String.raw`- **Descriptive**: summarise what the data shows. "What happened?"
- **Inferential**: use a sample to say something about the wider population. "Is it real, or just chance?"
- **Predictive**: forecast future or unseen values. "What will happen?"

**Spot the words.** If a question says *genuinely*, *significant* or *evidence that*, the aim is **inferential**, not descriptive. Those words mean a hypothesis test or a confidence interval.`},
      {h:'2. Big or personal data: always add the people side', body:String.raw`Quality and computing capacity are only half the answer. Always also give:
- **Privacy** and **consent**: was the data collected with permission, and is it kept safe?
- **Regulation**: data protection law (such as GDPR) limits how personal data can be used.
- **Ethics**: could the model discriminate, for example by using a proxy for a protected characteristic?`},
      {h:'3. The stages, in order', body:String.raw`1. Develop clear objectives
2. Identify the data needed
3. Collect the data
4. Process and clean it (this usually takes **the most time**)
5. Explore and analyse it
6. Model it
7. **Communicate** the results
8. **Monitor** and update the analysis

Two points to remember: **communicate comes before monitor**, and the process **is iterative**. You often loop back, for example to collect more data after exploring it.`},
    ],
    trap:'"Is there evidence that…" is an inferential question, even when it sounds like a simple description.',
    check:[
      {q:'An insurer asks whether claim frequency has genuinely increased this year. Which aim of data analysis is this?', a:'Inferential. "Genuinely" means we need to know if the change is more than random variation, so we would test it.'},
      {q:'Give four concerns when using a very large data set about customers.', a:'Any four of: data quality, computing capacity and speed, privacy, consent, regulation (for example GDPR), ethics and possible discrimination.'},
      {q:'Which stage usually takes the longest, and does monitoring come before or after communicating?', a:'Cleaning (processing) the data usually takes longest. Monitoring comes after communicating the results.'},
    ],
  },
  {
    code:'1.2.1', sub:'data-explore', mins:6, paper:'CS1B',
    title:'Exploratory data analysis (EDA) in R',
    intro:'EDA is your first look at the data, before any model. You are checking its shape, centre, spread, odd values and relationships.',
    sections:[
      {h:'The simple idea', body:String.raw`Before modelling, ask four questions:
- **Centre**: where is the middle? (mean, median)
- **Spread**: how varied is it? (standard deviation, IQR, range)
- **Shape**: is it symmetric or skewed? Any outliers?
- **Relationships**: do two variables move together?

EDA also catches data problems early, like missing values or impossible entries.`},
      {h:'Summary statistics', body:String.raw`- **Mean** is pulled by outliers. **Median** is not.
- If **mean > median**, the data is usually **positively (right) skewed**: a long tail of big values, like claim sizes.
- **IQR** = upper quartile minus lower quartile. It is the spread of the middle 50%.`},
      {h:'Which plot when', body:String.raw`- **Histogram**: the shape of one variable.
- **Boxplot**: median, quartiles and outliers. Great for comparing groups side by side.
- **Scatterplot**: the relationship between two variables.
- **Scatterplot matrix** (pairs): every pair of variables at once.`},
      {h:'The R you need', body:String.raw`- summary(x): min, quartiles, median, mean, max
- mean(x), median(x), var(x), sd(x)
- quantile(x), IQR(x)
- hist(x), boxplot(y ~ group, data = df)
- plot(x, y), pairs(df)
- For a data frame column: df\$age`},
    ],
    trap:'var() and sd() in R divide by n − 1 (sample versions). Use the same when working by hand unless told otherwise.',
    check:[
      {q:'Claim sizes have mean 2,400 and median 1,100. What does this suggest about the shape?', a:'Positive (right) skew. A few very large claims pull the mean above the median.'},
      {q:'Which plot would you use to compare claim amounts across three regions?', a:'Side-by-side boxplots, for example boxplot(amount ~ region, data = df).'},
      {q:'Which R function gives min, quartiles, median, mean and max in one go?', a:'summary(x).'},
    ],
  },
  {
    code:'1.2.2', sub:'data-corr', mins:8, paper:'CS1A + B',
    title:'Correlation: Pearson, Spearman and Kendall',
    intro:'Correlation measures how strongly two variables move together. All three measures run from −1 to +1.',
    sections:[
      {h:'The simple idea', body:String.raw`- **Pearson**: how close the points are to a **straight line**.
- **Spearman**: Pearson, but on the **ranks**. It measures any steadily increasing or decreasing (monotonic) link.
- **Kendall**: counts pairs of points that **agree** in order (concordant) against pairs that **disagree** (discordant).

Spearman and Kendall use ranks, so they are much less affected by outliers.`},
      {h:'The formulas', body:String.raw`**Pearson:** r = Sxy ÷ √(Sxx × Syy)

**Spearman** (no ties): rₛ = 1 − 6Σd² ÷ n(n² − 1), where d is the difference in ranks for each pair.

**Kendall:** τ = (nc − nd) ÷ ½n(n − 1), where nc and nd are the numbers of concordant and discordant pairs.`},
      {h:'Is it significant? (inference)', body:String.raw`"Significant" means **inferential**, so test it. To test H₀: ρ = 0 with Pearson's r (assuming bivariate normal data):

t = r√(n − 2) ÷ √(1 − r²), which follows a t distribution with n − 2 degrees of freedom.

To test ρ equals a non-zero value, or to build a confidence interval, use **Fisher's z**:

z = ½ ln[(1 + r) ÷ (1 − r)] is approximately Normal, with mean ½ ln[(1 + ρ) ÷ (1 − ρ)] and variance 1 ÷ (n − 3).`},
      {h:'The R you need', body:String.raw`- cor(x, y): Pearson
- cor(x, y, method = "spearman")
- cor(x, y, method = "kendall")
- cor.test(x, y): tests ρ = 0, gives the p-value and a CI
- cor.test(x, y, method = "spearman") for the rank version`},
    ],
    trap:'r = 0 only means no LINEAR link, not independence. And correlation never proves causation.',
    check:[
      {q:'A scatterplot shows a clear curve that always rises, with one big outlier. Which measure suits best?', a:'Spearman or Kendall. The link is monotonic but not linear, and rank measures resist the outlier.'},
      {q:'n = 27 and r = 0.4. Find the test statistic for H0: ρ = 0.', a:'t = 0.4 × √25 / √(1 − 0.16) = 2 / 0.9165 = 2.18, compared with t on 25 degrees of freedom. The 5% two-sided critical value is 2.060, so reject H0.'},
      {q:'Which method would you use to test H0: ρ = 0.5?', a:"Fisher's z transformation, because the t-test only works for ρ = 0."},
    ],
  },
  {
    code:'1.2.3', sub:'data-pca', mins:7, paper:'CS1A + B',
    title:'Principal component analysis (PCA)',
    intro:'PCA turns many related variables into a few new ones (components) that keep most of the information.',
    sections:[
      {h:'The simple idea', body:String.raw`Imagine 10 variables that overlap a lot. PCA finds new directions in the data:
- **PC1** points where the data varies the most.
- **PC2** captures the most of what is left, at right angles to PC1, and so on.
- The components are **uncorrelated** with each other.

Keep the first few and you reduce the dimension while losing little information.`},
      {h:'How it works', body:String.raw`1. **Centre** the data (and **scale** it if the units differ).
2. Find the covariance matrix (or the correlation matrix if scaled).
3. Find its **eigenvalues** and **eigenvectors**.
4. Each eigenvector gives the **loadings** (weights) of one component.
5. Each eigenvalue is the **variance** of that component.

Proportion of variance explained by component i = λᵢ ÷ (sum of all the eigenvalues)`},
      {h:'How many to keep', body:String.raw`- **Scree plot**: keep the components before the "elbow" where the line flattens.
- **Cumulative proportion**: keep enough to explain, say, 80 to 90% of the variance.
- **Kaiser rule** (scaled data): keep components with eigenvalue above 1.`},
      {h:'The R you need', body:String.raw`- pca <- prcomp(df, scale. = TRUE)
- summary(pca): proportion and cumulative proportion of variance
- pca\$rotation: the loadings (eigenvectors)
- pca\$sdev: standard deviations of the components
- pca\$x: the scores (each observation in the new axes)
- screeplot(pca, type = "lines")`},
    ],
    trap:'pca\\$sdev gives standard deviations. Eigenvalue = sdev squared, so square it before working out proportions.',
    check:[
      {q:'prcomp gives sdev = 1.6, 1.0, 0.6. What proportion of variance does PC1 explain?', a:'Eigenvalues are 2.56, 1.00 and 0.36, total 3.92. PC1 explains 2.56 / 3.92 = 65.3%.'},
      {q:'Why scale the data before PCA when variables are in different units?', a:'Otherwise the variable with the biggest numbers (largest variance) dominates PC1 just because of its units.'},
      {q:'Using the Kaiser rule on the eigenvalues above, how many components would you keep?', a:'One clearly (2.56). PC2 has eigenvalue exactly 1, so it is borderline; the scree plot and cumulative proportion would help decide.'},
    ],
  },
];
