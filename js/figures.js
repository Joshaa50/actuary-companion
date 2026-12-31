// Tabula — picture library for reading notes and flashcards (dual coding).
// Each figure is a small inline SVG built from code, so it works offline, follows
// light/dark theme (colours come from CSS classes in styles.css) and stays sharp.
// Use from data as  fig:'boxplot'  (readings sections, worked steps, cards).

const FIG = (()=>{
  const W=320;
  const svg=(h,body,label)=>`<svg class="fig" viewBox="0 0 ${W} ${h}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  const t=(x,y,s,cls='fg-t',anchor='middle')=>`<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
  const line=(x1,y1,x2,y2,cls='fg-line')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
  const arrowDefs=`<defs><marker id="fa" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="fg-arrowhead"/></marker></defs>`;
  // Seeded random so the same picture appears every time.
  const rng=seed=>()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
  const normal=r=>{let u=0,v=0;while(!u)u=r();while(!v)v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};

  const figs={
    // 1.1 — the three aims, with the words that give each away
    aims:()=>svg(150,[
      ['Descriptive','What happened?','summarise','fg-blue'],
      ['Inferential','Is it real?','"significant"','fg-teal'],
      ['Predictive','What next?','forecast','fg-amber'],
    ].map(([n,q,k,c],i)=>{const x=8+i*104;return `<rect x="${x}" y="10" width="96" height="128" rx="10" class="${c}-bg"/>${t(x+48,36,n,'fg-th')}${t(x+48,64,q,'fg-s')}${t(x+48,100,'clue:','fg-s')}${t(x+48,118,k,'fg-s fg-strong')}`;}).join(''),
      'Three aims: descriptive asks what happened, inferential asks is it real, predictive asks what next'),

    // 1.1 — the stages as a loop (it is iterative)
    stages:()=>{
      const st=['Objectives','Data needed','Collect','Clean (longest)','Explore','Model','Communicate','Monitor'];
      // pills are sized to their text; the ellipse keeps them clear of the centre label
      const cx=160,cy=118,RX=100,RY=92;
      const pts=st.map((_,i)=>{const a=-Math.PI/2+i*2*Math.PI/st.length;return [cx+RX*Math.cos(a),cy+RY*Math.sin(a)];});
      let b=arrowDefs+`<ellipse cx="${cx}" cy="${cy}" rx="${RX}" ry="${RY}" class="fg-ring"/>`;
      b+=t(cx,cy-2,'↻ it loops','fg-th')+t(cx,cy+16,'go back when needed','fg-xs');
      pts.forEach(([x,y],i)=>{const w=(st[i].length+3)*6.9+10;b+=`<rect x="${x-w/2}" y="${y-12}" width="${w}" height="24" rx="12" class="${i===3?'fg-amber-bg':i>=6?'fg-teal-bg':'fg-blue-bg'}"/>${t(x,y+4,(i+1)+'. '+st[i],'fg-s fg-strong')}`;});
      return svg(236,b,'Eight stages in a loop: objectives, data needed, collect, clean, explore, model, communicate, monitor');
    },

    // 1.2.1 — anatomy of a boxplot
    boxplot:()=>{
      const y=70,sx=v=>14+v*2.55; // values 0..100
      const q1=30,med=42,q3=58,iqr=q3-q1,fence=q3+1.5*iqr,whHi=96,whLo=12,out=104;
      let b=arrowDefs;
      b+=line(sx(whLo),y,sx(q1),y)+line(sx(q3),y,sx(whHi-10),y);
      b+=line(sx(whLo),y-12,sx(whLo),y+12)+line(sx(whHi-10),y-12,sx(whHi-10),y+12);
      b+=`<rect x="${sx(q1)}" y="${y-22}" width="${sx(q3)-sx(q1)}" height="44" class="fg-blue-bg fg-box"/>`;
      b+=`<line x1="${sx(med)}" y1="${y-22}" x2="${sx(med)}" y2="${y+22}" class="fg-median"/>`;
      b+=`<circle cx="${sx(out)}" cy="${y}" r="5" class="fg-red-dot"/>`;
      b+=`<line x1="${sx(fence)}" y1="${y-30}" x2="${sx(fence)}" y2="${y+30}" class="fg-dash"/>`;
      b+=t(sx(q1),y+44,'Q1','fg-s')+t(sx(med),y-30,'Median','fg-s fg-strong')+t(sx(q3),y+44,'Q3','fg-s');
      b+=t(8,y+80,'IQR = Q3 − Q1 (middle 50%)','fg-s','start');
      b+=t(sx(fence)+6,y-36,'Fence = Q3 + 1.5×IQR','fg-s fg-red','end');
      b+=t(316,y+50,'whisker ends at','fg-xs','end')+t(316,y+62,'last point inside','fg-xs','end');
      b+=t(sx(fence)+4,y-12,'outlier','fg-xs fg-red','start');
      return svg(160,b,'Boxplot: thick line is the median, box runs Q1 to Q3, fence at Q3 plus 1.5 IQR, whisker stops at the last point inside, outliers beyond');
    },

    // 1.2.1 — right skew: mean pulled past the median
    skew:()=>{
      const bars=[6,14,20,17,12,8,5,3,2,1,1];let b='';
      bars.forEach((h,i)=>{b+=`<rect x="${30+i*24}" y="${120-h*5}" width="20" height="${h*5}" class="fg-blue-fill"/>`;});
      b+=line(26,120,300,120,'fg-axis');
      b+=`<line x1="${30+3*24}" y1="14" x2="${30+3*24}" y2="120" class="fg-median"/>`+t(30+3*24,12,'median','fg-s fg-strong');
      b+=`<line x1="${30+4.6*24}" y1="24" x2="${30+4.6*24}" y2="120" class="fg-dash fg-red-stroke"/>`+t(30+4.6*24+30,30,'mean','fg-s fg-red');
      b+=t(240,70,'long tail of','fg-s')+t(240,86,'big claims →','fg-s');
      return svg(140,b,'Right-skewed histogram: a long tail of big values pulls the mean above the median');
    },

    // 1.2.1 — which plot when
    plots:()=>{
      let b='';const box=(x,title,sub,draw)=>`<rect x="${x}" y="6" width="98" height="128" rx="10" class="fg-card"/>${draw}${t(x+49,108,title,'fg-th')}${t(x+49,125,sub,'fg-xs')}`;
      const hist=[3,7,10,6,3].map((h,i)=>`<rect x="${20+i*14}" y="${86-h*6}" width="12" height="${h*6}" class="fg-blue-fill"/>`).join('');
      const bx=`<line x1="135" y1="56" x2="210" y2="56" class="fg-line"/><rect x="152" y="40" width="40" height="32" class="fg-blue-bg fg-box"/><line x1="168" y1="40" x2="168" y2="72" class="fg-median"/>`;
      const r=rng(7);let sc='';for(let i=0;i<14;i++){const x=232+r()*70,y=86-(x-232)*0.7+normal(r)*6;sc+=`<circle cx="${x}" cy="${y}" r="3" class="fg-blue-dot"/>`;}
      b+=box(6,'Histogram','shape of 1 variable',hist)+box(111,'Boxplot','compare groups',bx)+box(216,'Scatterplot','2 variables',sc);
      return svg(140,b,'Histogram for the shape of one variable, boxplot to compare groups, scatterplot for two variables');
    },

    // 1.2.1 — "y against x": which way round
    axes:()=>{
      let b=arrowDefs;
      b+=`<line x1="60" y1="130" x2="60" y2="20" class="fg-axis" marker-end="url(#fa)"/><line x1="60" y1="130" x2="200" y2="130" class="fg-axis" marker-end="url(#fa)"/>`;
      b+=`<text x="30" y="78" class="fg-th fg-red" text-anchor="middle" transform="rotate(-90 30 78)">mpg (y)</text>`+t(130,152,'wt (x)','fg-th fg-blue');
      const r=rng(3);for(let i=0;i<12;i++){const x=72+i*10,y=40+i*7+normal(r)*6;b+=`<circle cx="${x}" cy="${y}" r="3" class="fg-blue-dot"/>`;}
      b+=t(262,50,'"mpg against wt"','fg-s fg-strong')+t(262,72,'y = first word,','fg-s')+t(262,88,'goes UP the side','fg-s')+t(262,116,'plot(wt, mpg)','fg-code')+t(262,132,'x first in R','fg-xs');
      return svg(160,b,'Plot y against x: mpg goes up the vertical axis, wt along the bottom; in R plot(wt, mpg) puts x first');
    },

    // 1.2.1 / 1.2.2 — direction, strength and form
    forms:()=>{
      const panels=[['Strong +','r ≈ 0.9',(x,r)=>x+normal(r)*4],['Weak −','r ≈ −0.3',(x,r)=>60-x*0.4+normal(r)*14],['Curved','r misleads',(x,r)=>60-Math.pow(x-30,2)/20+normal(r)*3],['None','r ≈ 0',(x,r)=>r()*60]];
      let b='';
      panels.forEach(([n,s,f],i)=>{const ox=6+i*79,r=rng(11+i);b+=`<rect x="${ox}" y="6" width="73" height="120" rx="8" class="fg-card"/>`;
        for(let k=0;k<14;k++){const x=k*4.5;const y=f(x,r);b+=`<circle cx="${ox+8+x}" cy="${86-Math.max(0,Math.min(64,y))}" r="2.6" class="fg-blue-dot"/>`;}
        b+=t(ox+36,104,n,'fg-s fg-strong')+t(ox+36,119,s,'fg-xs');});
      b+=t(160,146,'Say all three: direction, strength, FORM','fg-s fg-strong');
      return svg(154,b,'Four scatterplots: strong positive, weak negative, curved, and no relationship. Describe direction, strength and form');
    },

    // 1.2.2 — the three correlation measures
    corrTypes:()=>{
      let b='';const card=(x,n,s1,s2,draw)=>`<rect x="${x}" y="6" width="98" height="140" rx="10" class="fg-card"/>${draw}${t(x+49,108,n,'fg-th')}${t(x+49,124,s1,'fg-xs')}${t(x+49,137,s2,'fg-xs')}`;
      let p='';const r=rng(5);for(let i=0;i<9;i++){const x=18+i*8,y=82-i*6+normal(r)*4;p+=`<circle cx="${x}" cy="${y}" r="2.6" class="fg-blue-dot"/>`;}p+=line(16,86,90,30,'fg-red-stroke fg-thin');
      let s='';for(let i=0;i<9;i++){const x=123+i*8,y=82-Math.pow(i,2.1)*0.85;s+=`<circle cx="${x}" cy="${y}" r="2.6" class="fg-teal-dot"/>`;}
      const k=`<circle cx="236" cy="70" r="4" class="fg-blue-dot"/><circle cx="262" cy="46" r="4" class="fg-blue-dot"/><circle cx="290" cy="58" r="4" class="fg-blue-dot"/>`+line(236,70,262,46,'fg-teal-stroke')+line(262,46,290,58,'fg-red-stroke')+t(244,86,'agree','fg-xs fg-teal')+t(292,86,'disagree','fg-xs fg-red');
      b+=card(6,'Pearson','straight line','sensitive to outliers',p)+card(111,'Spearman','ranks: any steady','rise or fall',s)+card(216,'Kendall','pairs that agree','vs disagree',k);
      return svg(152,b,'Pearson measures a straight line, Spearman uses ranks for any steady rise or fall, Kendall counts pairs that agree versus disagree');
    },

    // 1.2.2 / 3.3 — test decision: past the critical value = reject
    tdist:()=>{
      const xs=[],cx=150,sc=38;for(let x=-3.6;x<=3.6;x+=0.1){const y=Math.exp(-x*x/2);xs.push([cx+x*sc,120-y*90]);}
      const path='M'+xs.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L');
      const crit=2.06;const tail=xs.filter(p=>p[0]>=cx+crit*sc);
      const tailPath=`M${(cx+crit*sc).toFixed(1)} 120L`+tail.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L')+`L${tail[tail.length-1][0].toFixed(1)} 120Z`;
      let b=arrowDefs+`<path d="${tailPath}" class="fg-red-fill"/><path d="${path}" class="fg-curve"/>`+line(10,120,310,120,'fg-axis');
      b+=`<line x1="${cx+crit*sc}" y1="40" x2="${cx+crit*sc}" y2="120" class="fg-dash"/>`+t(cx+crit*sc,34,'critical value 2.06','fg-s');
      b+=`<line x1="${cx+2.6*sc}" y1="96" x2="${cx+2.6*sc}" y2="120" class="fg-stat"/>`+t(cx+2.6*sc+8,92,'t = 2.18','fg-s fg-strong','start');
      b+=t(cx,140,'Not past it: fail to reject H₀','fg-s')+t(cx+2.9*sc,140,'Past it: reject','fg-s fg-red');
      return svg(150,b,'Bell-shaped t curve with a shaded tail beyond the critical value 2.06. A statistic of 2.18 is past it, so reject H0');
    },

    // 1.2.3 — PCA: new axes along the spread
    pca:()=>{
      const r=rng(21);let b=arrowDefs;const cx=150,cy=80,a=-0.55;
      for(let i=0;i<46;i++){const u=normal(r)*42,v=normal(r)*11;b+=`<circle cx="${cx+u*Math.cos(a)-v*Math.sin(a)}" cy="${cy+u*Math.sin(a)+v*Math.cos(a)}" r="2.6" class="fg-blue-dot fg-faint"/>`;}
      const L=(len,ang,cls)=>`<line x1="${cx}" y1="${cy}" x2="${cx+len*Math.cos(ang)}" y2="${cy+len*Math.sin(ang)}" class="${cls}" marker-end="url(#fa)"/>`;
      b+=L(110,a,'fg-arrow-red')+L(34,a-Math.PI/2,'fg-arrow-teal');
      b+=t(cx+118*Math.cos(a)+4,cy+118*Math.sin(a)-4,'PC1: most spread','fg-s fg-red','end')+t(cx+40*Math.cos(a-Math.PI/2)-6,cy+40*Math.sin(a-Math.PI/2)-4,'PC2: what\'s left','fg-s fg-teal','end');
      b+=t(160,156,'Arrows are at right angles: components are uncorrelated','fg-xs');
      return svg(164,b,'A cloud of points with PC1 along the longest spread and PC2 at right angles to it');
    },

    // 1.2.3 — scree plot and proportions
    scree:()=>{
      const ev=[2.6,0.9,0.3,0.2],tot=4;let b=line(40,120,300,120,'fg-axis')+line(40,120,40,14,'fg-axis');
      const px=i=>70+i*70,py=v=>120-v*38;
      ev.forEach((v,i)=>{b+=`<rect x="${px(i)-18}" y="${py(v)}" width="36" height="${120-py(v)}" class="${i===0?'fg-blue-fill':'fg-mute-fill'}"/>`+t(px(i),py(v)-6,v.toFixed(1),'fg-s fg-strong')+t(px(i),134,'PC'+(i+1),'fg-xs')+t(px(i),148,Math.round(v/tot*100)+'%','fg-xs fg-blue');});
      b+=`<polyline points="${ev.map((v,i)=>px(i)+','+py(v)).join(' ')}" class="fg-curve"/>`;
      b+=t(px(1)+40,py(0.9)-22,'← elbow: keep','fg-s fg-red','start')+t(px(1)+40,py(0.9)-8,'what\'s before it','fg-s fg-red','start');
      b+=t(316,12,'proportion = eigenvalue ÷ total (4.0)','fg-xs fg-strong','end');
      return svg(156,b,'Scree plot of eigenvalues 2.6, 0.9, 0.3 and 0.2: proportions 65, 23, 8 and 5 percent, elbow after PC2');
    },

    // 1.2.3 — read signs in loadings (mtcars PC1)
    loadings:()=>{
      const L=[['mpg',-0.51],['hp',0.47],['wt',0.50],['disp',0.52]];const zx=172;let b=line(zx,10,zx,128,'fg-axis');
      L.forEach(([n,v],i)=>{const y=18+i*28,w=v*170;b+=`<rect x="${v<0?zx+w:zx}" y="${y}" width="${Math.abs(w)}" height="20" class="${v<0?'fg-red-fill':'fg-blue-fill'}"/>`+t(v<0?zx+w-6:zx+w+6,y+15,n+' '+v.toFixed(2),'fg-s fg-strong',v<0?'end':'start');});
      b+=t(80,140,'← economy','fg-s fg-red')+t(240,140,'size & power →','fg-s fg-blue');
      return svg(150,b,'mtcars PC1 loadings: mpg negative, hp, wt and disp positive. PC1 contrasts size and power against economy');
    },

    // 1.1 — the people side of data, as four tiles
    people:()=>svg(132,[
      ['🔒','Privacy','fg-blue'],['✅','Consent','fg-teal'],['📜','Regulation','fg-amber'],['⚖️','Fairness','fg-blue'],
    ].map(([ic,n,c],i)=>{const x=8+(i%2)*156,y=6+Math.floor(i/2)*62;return `<rect x="${x}" y="${y}" width="148" height="54" rx="10" class="${c}-bg"/><text x="${x+26}" y="${y+35}" font-size="22" text-anchor="middle">${ic}</text>${t(x+50,y+33,n,'fg-th','start')}`;}).join(''),
      'Four people concerns: privacy, consent, regulation such as GDPR, and fairness'),

    // 1.2.2 — say this, not that
    wording:()=>{
      const rows=[['5% significance level','5% confidence'],['insufficient evidence','"no correlation"'],['evidence of correlation','"proves" it']];
      let b=`<rect x="6" y="6" width="150" height="152" rx="10" class="fg-teal-bg"/><rect x="164" y="6" width="150" height="152" rx="10" class="fg-amber-bg"/>`;
      b+=t(81,30,'✓ Say','fg-th fg-teal')+t(239,30,'✗ Don\'t say','fg-th fg-red');
      rows.forEach(([a,c],i)=>{const y=66+i*40;b+=t(81,y,a,'fg-s fg-strong')+t(239,y,c,'fg-s');});
      return svg(164,b,'Say: 5% significance level, insufficient evidence, evidence of correlation. Do not say: 5% confidence, no correlation, proves');
    },

    // 1.2.3 — eigenvalue is the AREA of the square on the standard deviation
    eigen:()=>{
      const u=46,x0=30,y0=126;let b='';
      b+=line(x0,y0+8,x0+1.6*u,y0+8,'fg-line')+t(x0+0.8*u,y0+24,'sdev = 1.6','fg-s fg-strong');
      b+=`<rect x="${x0}" y="${y0-1.6*u}" width="${1.6*u}" height="${1.6*u}" class="fg-blue-bg fg-box"/>`+t(x0+0.8*u,y0-0.8*u+5,'2.56','fg-th');
      b+=t(190,46,'Square the sdev:','fg-s','start')+t(190,68,'1.6² = 2.56','fg-th fg-blue','start');
      b+=t(190,96,'= eigenvalue','fg-s fg-strong','start')+t(190,112,'= variance','fg-s fg-strong','start');
      b+=t(190,140,'✗ never √ the eigenvalue','fg-xs fg-red','start');
      return svg(156,b,'Eigenvalue is the square of the standard deviation: sdev 1.6 squared is 2.56, the variance');
    },

    // 1.2.3 — why scale: unscaled variances in mtcars vs scaled
    scale:()=>{
      const V=[['disp',15360],['hp',4701],['mpg',36],['wt',1]];let b='';
      b+=t(80,14,'Unscaled variance','fg-s fg-strong')+t(240,14,'Scaled (all = 1)','fg-s fg-strong');
      V.forEach(([n,v],i)=>{const y=26+i*26;const w=Math.max(2,v/15360*110);
        b+=t(30,y+14,n,'fg-xs','end')+`<rect x="34" y="${y}" width="${w}" height="16" class="${i===0?'fg-red-fill':'fg-mute-fill'}"/>`;
        b+=t(190,y+14,n,'fg-xs','end')+`<rect x="194" y="${y}" width="90" height="16" class="fg-blue-fill"/>`;});
      b+=t(80,140,'disp swamps PC1','fg-xs fg-red')+t(240,140,'fair contest','fg-xs fg-blue');
      return svg(148,b,'Unscaled, disp has by far the biggest variance and dominates PC1. Scaled, every variable has variance 1');
    },

    // 2.1.1 — three discrete shapes and their clue words
    discrete:()=>{
      const binom=(n,p)=>{const f=[1];for(let k=1;k<=n;k++)f[k]=f[k-1]*k;return Array.from({length:n+1},(_,k)=>f[n]/(f[k]*f[n-k])*p**k*(1-p)**(n-k));};
      const pois=l=>Array.from({length:9},(_,k)=>{let f=1;for(let i=2;i<=k;i++)f*=i;return Math.exp(-l)*l**k/f;});
      const geom=p=>Array.from({length:8},(_,k)=>p*(1-p)**k);
      const sets=[['Binomial',binom(8,0.3),'successes in n tries','fg-blue'],['Poisson',pois(2.5),'count in a period','fg-teal'],['Geometric',geom(0.35),'tries to 1st success','fg-amber']];
      let b='';
      sets.forEach(([n,ps,clue,c],i)=>{const x=8+i*104,mx=Math.max(...ps),bw=78/ps.length;
        b+=`<rect x="${x}" y="6" width="96" height="140" rx="10" class="fg-card"/>`;
        ps.forEach((v,k)=>{const h=v/mx*56;b+=`<rect x="${x+9+k*bw}" y="${76-h}" width="${bw-2}" height="${h}" class="${c==='fg-blue'?'fg-blue-fill':c==='fg-teal'?'fg-teal-fill':'fg-amber-fill'}"/>`;});
        b+=line(x+8,77,x+88,77,'fg-axis')+t(x+48,98,n,'fg-th');
        const w=clue.split(' ');const mid=Math.ceil(w.length/2);b+=t(x+48,116,w.slice(0,mid).join(' '),'fg-xs')+t(x+48,130,w.slice(mid).join(' '),'fg-xs');});
      return svg(152,b,'Binomial counts successes in n tries, Poisson counts events in a period, geometric counts tries until the first success');
    },

    // 2.1.2 — continuous shapes: symmetric, waiting time, heavy tail
    continuous:()=>{
      const curve=(f,x0,w,h,c)=>{let d='';for(let i=0;i<=40;i++){const u=i/40,y=f(u);d+=(i?'L':'M')+(x0+8+u*80).toFixed(1)+' '+(78-y*h).toFixed(1);}return `<path d="${d}" class="${c}" fill="none" stroke-width="2.5"/>`;};
      const norm=u=>Math.exp(-(((u-0.5)*6)**2)/2);
      const expo=u=>Math.exp(-u*4);
      const heavy=u=>{const x=u*6+0.05;return Math.exp(-((Math.log(x)-0.2)**2)/(2*0.8**2))/x/1.5;};
      const sets=[['Normal',norm,'symmetric','fg-blue-stroke'],['Exponential',expo,'waiting time','fg-teal-stroke'],['Lognormal, Pareto',heavy,'big claims','fg-red-stroke']];
      let b='';
      sets.forEach(([n,f,clue,c],i)=>{const x=8+i*104;
        b+=`<rect x="${x}" y="6" width="96" height="140" rx="10" class="fg-card"/>`+curve(f,x,96,58,c)+line(x+8,79,x+88,79,'fg-axis');
        const nw=n.split(', ');b+=t(x+48,100,nw[0]+(nw[1]?',':''),'fg-th')+(nw[1]?t(x+48,116,nw[1],'fg-th'):'');
        b+=t(x+48,nw[1]?134:120,clue,'fg-xs');});
      return svg(152,b,'Normal is symmetric, exponential models waiting times, lognormal and Pareto have long right tails for large claims');
    },

    // 2.1.3 — what d, p, q and r do in R
    dpqr:()=>{
      const x0=20,w=280,base=110,f=u=>Math.exp(-(((u-0.45)*5)**2)/2);
      const X=u=>x0+u*w,Y=u=>base-f(u)*80;let d='',a=`M${X(0)} ${base}`;
      for(let i=0;i<=60;i++){const u=i/60;d+=(i?'L':'M')+X(u).toFixed(1)+' '+Y(u).toFixed(1);if(u<=0.62)a+=` L${X(u).toFixed(1)} ${Y(u).toFixed(1)}`;}
      a+=` L${X(0.62)} ${base} Z`;
      let b=`<path d="${a}" class="fg-blue-bg"/><path d="${d}" class="fg-curve"/>`+line(x0,base,x0+w,base,'fg-axis');
      b+=line(X(0.62),base,X(0.62),Y(0.62),'fg-red-stroke')+`<circle cx="${X(0.62)}" cy="${Y(0.62)}" r="4" class="fg-red-dot"/>`;
      b+=t(X(0.36),base-14,'p = area to the left','fg-s fg-strong fg-blue')+t(X(0.62),base+16,'q = this x','fg-s fg-strong');
      b+=t(X(0.62)+8,Y(0.62)-6,'d = height','fg-s fg-red','start');
      return svg(136,b,'In R, d gives the height, p the area to the left, q the x value for an area, and r random values');
    },

    // 2.1.4 — Poisson process: events on a timeline, exponential gaps
    poisproc:()=>{
      const ev=[0.06,0.17,0.21,0.44,0.52,0.78,0.93];const X=u=>16+u*288,y=60;
      let b=arrowDefs+`<line x1="10" y1="${y}" x2="312" y2="${y}" class="fg-axis" marker-end="url(#fa)"/>`;
      ev.forEach(u=>{b+=`<circle cx="${X(u)}" cy="${y}" r="6" class="fg-red-dot"/>`;});
      b+=`<path d="M${X(0.21)} ${y+14} Q${(X(0.21)+X(0.44))/2} ${y+34} ${X(0.44)} ${y+14}" class="fg-teal-stroke" fill="none"/>`+t((X(0.21)+X(0.44))/2,y+46,'gap ~ Exp(λ)','fg-s fg-strong fg-teal');
      b+=`<rect x="${X(0.44)}" y="${y-30}" width="${X(1)-X(0.44)}" height="16" rx="4" class="fg-blue-bg"/>`+t((X(0.44)+X(1))/2,y-18,'count in time t ~ Poisson(λt)','fg-xs fg-strong');
      b+=t(300,y+22,'time','fg-xs','end');
      return svg(116,b,'A Poisson process: events at random times. Gaps between events are exponential with rate lambda; the count in time t is Poisson with mean lambda t');
    },

    // 2.1.5 — inverse transform: pick u on the y-axis, read x off the CDF
    inverse:()=>{
      const x0=40,w=240,base=128,top=16,F=v=>1-Math.exp(-v*2.2),X=v=>x0+v*w,Y=p=>base-p*(base-top);
      let d='';for(let i=0;i<=50;i++){const v=i/50;d+=(i?'L':'M')+X(v).toFixed(1)+' '+Y(F(v)).toFixed(1);}
      const u=0.7,xv=-Math.log(1-u)/2.2;
      let b=arrowDefs+line(x0,base,x0+w+10,base,'fg-axis')+line(x0,base,x0,top-6,'fg-axis')+`<path d="${d}" class="fg-curve"/>`;
      b+=`<line x1="${x0}" y1="${Y(u)}" x2="${X(xv)}" y2="${Y(u)}" class="fg-red-stroke" marker-end="url(#fa)"/>`;
      b+=`<line x1="${X(xv)}" y1="${Y(u)}" x2="${X(xv)}" y2="${base}" class="fg-red-stroke" marker-end="url(#fa)"/>`;
      b+=t(x0-6,Y(u)+4,'u','fg-th fg-red','end')+t(x0-6,top+4,'1','fg-xs','end')+t(X(xv),base+16,'x = F⁻¹(u)','fg-s fg-strong fg-red');
      b+=t(X(0.78),Y(F(0.78))+22,'F(x), the CDF','fg-s fg-blue');
      return svg(150,b,'Inverse transform: take a random u between 0 and 1 on the vertical axis, go across to the CDF and down to read x');
    },

    // 2.2 — joint table with marginal totals
    joint:()=>{
      const P=[[0.1,0.2,0.1],[0.2,0.3,0.1]],cx=[118,180,242],ry=[58,92],tot=[0.3,0.5,0.2],rt=[0.4,0.6];
      let b=`<rect x="88" y="40" width="186" height="70" rx="6" class="fg-blue-bg"/>`;
      b+=t(180,16,'Y','fg-th')+cx.map((x,j)=>t(x,32,String(j),'fg-s fg-strong')).join('')+t(298,32,'total','fg-xs fg-strong');
      b+=t(40,78,'X','fg-th')+ry.map((y,i)=>t(66,y+5,String(i),'fg-s fg-strong')).join('');
      P.forEach((r,i)=>r.forEach((v,j)=>{b+=t(cx[j],ry[i]+5,v.toFixed(1),'fg-t');}));
      ry.forEach((y,i)=>{b+=t(298,y+5,rt[i].toFixed(1),'fg-t fg-strong fg-teal');});
      b+=line(88,118,274,118,'fg-axis')+cx.map((x,j)=>t(x,136,tot[j].toFixed(1),'fg-t fg-strong fg-teal')).join('')+t(298,136,'1','fg-t fg-strong');
      b+=t(180,156,'Add across or down → marginal (teal)','fg-xs fg-strong');
      return svg(164,b,'Joint probability table of X and Y with row and column totals, which are the marginal distributions');
    },

    // 2.3 — total variance = within groups + between group means
    totalvar:()=>{
      const r=rng(7);let b=line(20,120,300,120,'fg-axis');
      const groups=[[90,'fg-blue-dot'],[220,'fg-teal-dot']];
      groups.forEach(([m,c],g)=>{const xs=[-36,-24,-14,-6,0,6,14,24,36];xs.forEach((d,i)=>{b+=`<circle cx="${m+d}" cy="${100-(i%3)*12}" r="5" class="${c}"/>`;});
        b+=line(m,30,m,120,'fg-dash')+t(m,24,g?'E[Y | X = 1]':'E[Y | X = 0]','fg-xs fg-strong');});
      b+=`<line x1="90" y1="152" x2="220" y2="152" class="fg-red-stroke"/>`+t(155,168,'between: Var(E[Y | X])','fg-s fg-red');
      b+=t(90,136,'within','fg-xs')+t(220,136,'within','fg-xs');
      return svg(176,b,'Total variance is the average spread within each group, E of Var of Y given X, plus the spread between the group means, Var of E of Y given X');
    },

    // 2.4 — a generating function as a machine that gives moments
    mgf:()=>{
      const box=(x,w,a,b2,c)=>`<rect x="${x}" y="22" width="${w}" height="62" rx="10" class="${c}"/>`+t(x+w/2,48,a,'fg-th')+t(x+w/2,68,b2,'fg-xs fg-strong');
      let b=arrowDefs+box(6,88,'X','distribution','fg-blue-bg')+box(116,88,'M(t)','= E[e^(tX)]','fg-teal-bg')+box(226,88,'moments','mean, variance','fg-amber-bg');
      b+=`<line x1="96" y1="53" x2="112" y2="53" class="fg-line" marker-end="url(#fa)"/><line x1="206" y1="53" x2="222" y2="53" class="fg-line" marker-end="url(#fa)"/>`;
      b+=t(215,104,'differentiate, put t = 0','fg-xs fg-strong fg-red');
      b+=t(160,128,'M′(0) = E[X]  ·  M″(0) = E[X²]','fg-s fg-strong');
      return svg(140,b,'A moment generating function: from the distribution build M of t equals E of e to the t X, then differentiate and set t to 0 to get the moments');
    },

    // 2.5 — sample means of a skewed distribution become bell-shaped
    clt:()=>{
      const r=rng(11);const expo=()=>-Math.log(1-r());
      const sets=[[1,'n = 1',0,4],[4,'n = 4',0,2.6],[30,'n = 30',0.4,1.6]];let b='';
      sets.forEach(([n,lab,lo,hi],i)=>{const x=8+i*104,bins=new Array(12).fill(0);
        for(let k=0;k<1500;k++){let m=0;for(let j=0;j<n;j++)m+=expo();m/=n;const bi=Math.floor((m-lo)/(hi-lo)*12);if(bi>=0&&bi<12)bins[bi]++;}
        const mx=Math.max(...bins);b+=`<rect x="${x}" y="6" width="96" height="120" rx="10" class="fg-card"/>`;
        bins.forEach((v,k)=>{const h=v/mx*64;b+=`<rect x="${x+8+k*6.7}" y="${82-h}" width="5.6" height="${h}" class="${i===2?'fg-blue-fill':'fg-mute-fill'}"/>`;});
        b+=line(x+6,83,x+90,83,'fg-axis')+t(x+48,102,lab,'fg-th')+t(x+48,118,i===0?'skewed':i===1?'less skewed':'bell shape','fg-xs');});
      b+=t(160,142,'Averages of n values → normal as n grows','fg-xs fg-strong');
      return svg(150,b,'Histograms of sample means from a skewed distribution: skewed at n equals 1, less skewed at 4, bell-shaped at 30');
    },

    // 2.6 — which sampling distribution
    sampling:()=>{
      const rows=[['Mean, σ known','N(μ, σ²/n)','fg-blue-bg'],['Mean, σ unknown (use S)','t with n − 1 df','fg-teal-bg'],['One variance S²','χ² with n − 1 df','fg-amber-bg'],['Two variances','F (n₁ − 1, n₂ − 1)','fg-blue-bg']];
      let b='';rows.forEach(([a,c,cl],i)=>{const y=6+i*38;b+=`<rect x="6" y="${y}" width="308" height="32" rx="8" class="${cl}"/>`+t(16,y+21,a,'fg-s','start')+t(306,y+21,c,'fg-s fg-strong','end');});
      return svg(160,b,'Mean with sigma known: normal. Mean with sigma unknown: t on n minus 1. One variance: chi-squared on n minus 1. Two variances: F');
    },
  };
  return {render:name=>figs[name]?`<figure class="fig-wrap">${figs[name]()}</figure>`:'' ,has:name=>!!figs[name]};
})();
