export const projects = [
 { name:'acme-web', description:'Customer-facing web application and storefront.', count:42, score:96, scanned:'2 minutes ago', initials:'AW', color:'green' },
 { name:'api-service', description:'Core REST API powering the Acme platform.', count:28, score:82, scanned:'1 hour ago', initials:'AS', color:'blue' },
 { name:'design-system', description:'Shared component library and design tokens.', count:16, score:100, scanned:'Yesterday', initials:'DS', color:'purple' },
 { name:'internal-tools', description:'Internal dashboards and operational utilities.', count:35, score:68, scanned:'2 days ago', initials:'IT', color:'amber' },
]
export const dependencies = [
 {name:'react',version:'18.2.0',latest:'19.0.0',status:'Outdated',project:'acme-web',type:'Production'},
 {name:'express',version:'4.18.2',latest:'4.21.2',status:'Outdated',project:'api-service',type:'Production'},
 {name:'axios',version:'1.7.2',latest:'1.7.9',status:'Up to date',project:'acme-web',type:'Production'},
 {name:'lodash',version:'4.17.20',latest:'4.17.21',status:'Vulnerable',project:'internal-tools',type:'Production'},
 {name:'vite',version:'5.4.1',latest:'6.0.5',status:'Outdated',project:'design-system',type:'Development'},
 {name:'mongoose',version:'8.5.0',latest:'8.9.3',status:'Up to date',project:'api-service',type:'Production'},
 {name:'jsonwebtoken',version:'9.0.2',latest:'9.0.2',status:'Up to date',project:'api-service',type:'Production'},
]
export const vulnerabilities = [
 {severity:'Critical',pkg:'lodash',id:'CVE-2021-23337',description:'Command injection vulnerability in the template function.',fixed:'4.17.21',project:'internal-tools'},
 {severity:'High',pkg:'express',id:'CVE-2024-29041',description:'Open redirect in res.location() and res.redirect().',fixed:'4.19.2',project:'api-service'},
 {severity:'Medium',pkg:'axios',id:'GHSA-wf5p-g6vw-rhxx',description:'Cross-Site Request Forgery vulnerability in Axios.',fixed:'1.7.4',project:'acme-web'},
]
export const scans = [
 {project:'acme-web',date:'Dec 12, 2026 · 9:42 AM',deps:42,issues:0,status:'Completed'},
 {project:'api-service',date:'Dec 12, 2026 · 8:16 AM',deps:28,issues:1,status:'Completed'},
 {project:'design-system',date:'Dec 11, 2026 · 4:30 PM',deps:16,issues:0,status:'Completed'},
 {project:'internal-tools',date:'Dec 10, 2026 · 11:08 AM',deps:35,issues:2,status:'Completed'},
]
