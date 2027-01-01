'use strict';

// Loads the real .vj template files shipped inside the extension. Each template is
// runnable as-is — users can press ▶ Run immediately or edit the sentences. (Vajra 5.2)
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, 'templates');

const META = [
  { id: 'starter', file: 'starter.vj', label: '⚡ Starter — hello world', description: 'Minimal .vj program: say, interpolation and a commented website example' },
  { id: 'landing', file: 'landing.vj', label: '🚀 Landing page — SaaS product', description: 'Nav, hero, feature cards, pricing table, signup form and footer' },
  { id: 'portfolio', file: 'portfolio.vj', label: '👤 Portfolio — personal site', description: 'Hero, about, skill tags, project cards and contact form' },
  { id: 'docs', file: 'docs.vj', label: '📖 Documentation site', description: 'Docs layout with code blocks, command table, FAQ cards and notes' },
  { id: 'dashboard', file: 'dashboard.vj', label: '📊 Dashboard — metrics & table', description: 'Metric cards built in a loop, request table, notes and nav' },
  { id: 'contact', file: 'contact.vj', label: '✉️ Contact page — smart form', description: 'Contact form using smart web.input defaults plus info cards' },
  { id: 'security-lab', file: 'security-lab.vj', label: '🛡️ Security lab report (authorized only)', description: 'Scope guard, method checklist, sample check and findings table' },
  { id: 'startup', file: 'startup.vj', label: '🌟 Startup landing — rich sections', description: 'Hero, stats, features, steps, pricing, testimonial, FAQ, CTA and form' },
  { id: 'class-demo', file: 'class-demo.vj', label: '🧩 Classes, lambdas & modules tour', description: 'Class with init/methods, default params, lambdas, list methods, try/throw' },
  { id: 'api-server', file: 'api-server.vj', label: '🌐 API server — REST routes', description: 'server.create(), JSON routes, :params, query, POST body and 404s tested in-memory' },
  { id: 'data-report', file: 'data-report.vj', label: '📈 Data report — CSV + stats', description: 'csv.records, stats (mean/median/stddev), comprehensions and a live report page' },
  { id: 'animation', file: 'animation.vj', label: '🎬 Animation — title card (Record WebM)', description: '2D scene with shapes, easing and timelines; preview records a WebM video' },
  { id: 'cartoon', file: 'cartoon.vj', label: '🧸 Cartoon — bouncy character from shapes', description: 'Cartoon character built from circles, ellipses, polygons and paths with bounce animation' },
  { id: 'scene-3d', file: 'scene-3d.vj', label: '🧊 3D scene — cube + spheres + camera', description: 'Software 3D engine: rotating box, glowing spheres, grid floor and camera moves' },
  { id: 'fullstack', file: 'fullstack.vj', label: '🧱 Full-stack app — API + frontend', description: 'JSON API routes tested in-memory plus an HTML frontend preview (serve with CLI)' },
  { id: 'blank', file: 'blank.vj', label: '📄 Blank file', description: 'An empty .vj file with just a header comment' }
];

const templates = META.map(m => ({
  id: m.id,
  label: m.label,
  description: m.description,
  code: fs.readFileSync(path.join(DIR, m.file), 'utf8')
}));

function get(id) {
  return templates.find(t => t.id === id) || null;
}

module.exports = { templates, get };
