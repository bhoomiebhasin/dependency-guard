import { ArrowUpRight } from 'lucide-react'
export function PageHeader({eyebrow,title,description,action}) { return <div className="page-header"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div>{action}</div>}</div> }
export function StatCard({label,value,change,icon:Icon,tone='green',caption}) { return <article className="panel stat-card"><div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}><Icon size={18}/></span></div><div className="stat-value">{value}</div><div className="stat-foot"><span className={tone==='red'?'negative':'positive'}>{change}</span><span>{caption}</span></div></article> }
export function StatusBadge({status}) { const css=status.toLowerCase().replaceAll(' ','-'); return <span className={`badge ${css}`}><i/>{status}</span> }
export function SectionTitle({title,detail,action}) {return <div className="section-title"><div><h2>{title}</h2>{detail&&<span>{detail}</span>}</div>{action}</div>}
export function Score({value}) { const color=value>=90?'#34d399':value>=75?'#fbbf24':'#fb7185'; return <span className="score"><i style={{background:color}}/>{value}</span> }
export function ViewAll({to='/projects'}) {return <a className="text-link" href={to}>View all <ArrowUpRight size={14}/></a>}
