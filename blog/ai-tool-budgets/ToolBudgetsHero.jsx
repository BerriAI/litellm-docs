import React from 'react';
import styles from './launch.module.css';

const tools = [
  {name:'Cursor',logo:'cursor.svg',spend:50,limit:50,status:'At limit'},
  {name:'Claude Code',logo:'claude.svg',spend:42,limit:50,status:'Team default'},
  {name:'Codex',logo:'codex.svg',spend:12,limit:25,status:'Team default'},
  {name:'GitHub Copilot',logo:'github_copilot.svg',spend:9,limit:25,status:'Team default'},
];
const ink='#f4f5f7', muted='#d4e0ff', alert='#ffd0da', blue='#263cdb';
const logo=(tool,x,y,size)=><image href={'/img/ai-tool-budgets/logos/'+tool.logo} x={x} y={y} width={size} height={size} style={{filter:'brightness(0) invert(1)'}}/>;

function BudgetChart({compact=false}) {
  const start=compact?300:600, width=compact?240:450, cap=start+width;
  return <svg className={compact?styles.compactScene:undefined} viewBox={compact?'0 0 720 620':'0 0 1400 740'} role="img" aria-label="Illustrative member budgets. Cursor has spent $50 of $50 and reached its limit. Claude Code has spent $42 of $50, Codex $12 of $25, and GitHub Copilot $9 of $25.">
    <g fontFamily="Geist,Arial,sans-serif">
      <text x={compact?40:154} y={compact?30:323} fontSize={compact?23:27} fill={ink}>Four tool limits for one member</text>
      {!compact&&<text x="1246" y="323" textAnchor="end" fontSize="20" fill={muted}>SPEND / LIMIT</text>}
      {tools.map((tool,index)=>{
        const y=compact?150+index*102:414+index*66;
        const atLimit=tool.spend>=tool.limit;
        return <g key={tool.name}>
          {logo(tool,compact?40:154,y-22,compact?38:34)}
          <text x={compact?98:204} y={y-1} fontSize={compact?24:23} fill={ink}>{tool.name}</text>
          <text x={compact?98:204} y={y+26} fontSize={compact?17:18} fill={atLimit?alert:muted}>{tool.status}</text>
          <rect x={start} y={y-12} width={width} height="22" rx="3" fill="rgba(255,255,255,.1)"/>
          <rect x={start} y={y-12} width={width*tool.spend/tool.limit} height="22" rx="3" fill={atLimit?alert:'#dbe7ff'}/>
          <text x={compact?680:1246} y={y+8} textAnchor="end" fontSize={compact?24:30} fill={atLimit?alert:ink}>${tool.spend} / ${tool.limit}</text>
        </g>;
      })}
      <path d={`M${cap},${compact?110:382} V${compact?520:642}`} stroke={blue} strokeWidth="8"/>
      <path d={`M${cap},${compact?110:382} V${compact?520:642}`} stroke={alert} strokeWidth="3.5"/>
      <circle cx={cap} cy={compact?520:642} r="5" fill={alert}/>
      <rect x={cap-95} y={compact?60:340} width="190" height={compact?44:38} rx="5" fill={alert}/>
      <text x={cap} y={compact?89:366} textAnchor="middle" fontSize="22" fontWeight="600" fill={blue}>100% · tool limit</text>
      <path d={`M${cap-7},${compact?104:378} L${cap},${compact?112:386} L${cap+7},${compact?104:378}`} fill={alert}/>
      <text x={start} y={compact?560:672} fontFamily="Geist Mono,monospace" fontSize={compact?20:19} fill={muted}>0%</text>
      <text x={cap} y={compact?560:672} textAnchor="end" fontFamily="Geist Mono,monospace" fontSize={compact?20:19} fill={muted}>100%</text>
      <path d={compact?'M40,586 H680':'M154,690 H1246'} stroke="rgba(255,255,255,.22)"/>
      <text x={compact?40:154} y={compact?616:723} fontFamily="Geist Mono,monospace" fontSize={compact?18:14} fill={muted}>ILLUSTRATIVE MEMBER SPEND · USD</text>
      {!compact&&<text x="1246" y="723" textAnchor="end" fontFamily="Geist Mono,monospace" fontSize="14" fill={muted}>TEAM LIMITS ALSO APPLY</text>}
    </g>
  </svg>;
}

export default function ToolBudgetsHero() {
  return <section className={styles.hero} data-full-width data-palette="cobalt" aria-labelledby="ai-tool-budgets-title">
    <div className={styles.heroInner}>
      <header className={styles.heading}>
        <div className={styles.masthead}><img src="/img/brand/litellm-logo-white.png" width="130" height="35" alt="LiteLLM"/><p className={styles.eyebrow}>AI GATEWAY / COST CONTROLS</p></div>
        <h1 id="ai-tool-budgets-title">Per AI Tool Limits</h1>
        <p className={styles.subtitle}>Set a separate budget for each coding tool.</p>
      </header>
      <div className={styles.scene}><BudgetChart/></div>
      <BudgetChart compact/>
    </div>
  </section>;
}

export function ProductScreenshot({src,alt,children}) {
  return <figure className={styles.productShot} data-full-width><a href={src} aria-label={'View full-size image. '+alt}><img src={src} alt={alt} loading="lazy"/></a><figcaption>{children} <a href={src}>View full size</a>.</figcaption></figure>;
}
