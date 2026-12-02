import { createApp, defineComponent, h } from 'vue'
import { createRouter, createWebHistory, RouterLink, RouterView, useRoute } from 'vue-router'

const root = document.getElementById('saleroom-app')
const lots = [
  { slug: 'art-deco-lamp', name: 'Art Deco table lamp', estimate: '£120–£180', image: '1507473885765-e6ed057f782c', story: 'An opaline shade and slender metal stem give this table lamp its distinctive silhouette.' },
  { slug: 'rolex-vintage-watch', name: 'Vintage wristwatch', estimate: '£900–£1,300', image: '1523170335258-f5ed11844a49', story: 'A vintage wristwatch with a clean dial and a warm, timeworn finish.' },
  { slug: 'edwardian-diamond-brooch', name: 'Edwardian-style brooch', estimate: '£180–£250', image: '1573408301185-9146fe634ad0', story: 'An ornate example of period-inspired jewellery, with delicate settings and a bright finish.' },
]
const link = (to, label, className) => h(RouterLink, { to, class: className }, { default: () => label })
const locations = JSON.parse(root.dataset.paths).map((path, index) => ({
  path,
  name: path.split('/').filter(Boolean).slice(1).join(' / ').replace(/(^|[- /])([a-z])/g, (_, gap, letter) => (gap === '-' ? ' ' : gap) + letter.toUpperCase()),
  lots: [lots[index % lots.length], lots[(index + 1) % lots.length]],
  hours: ['Monday–Friday, 9 am–5 pm', 'Tuesday–Saturday, 10 am–4 pm', 'Monday–Thursday, 10 am–4 pm'][index % 3],
  service: ['Fine art, lighting and decorative interiors', 'Watches, jewellery and collectors’ pieces', 'Antiques, furniture and estate collections'][index % 3],
}))

const sections = [
  ['/', 'Home'],
  ['/auctions/', 'Auctions'],
  ['/salerooms/', 'Salerooms'],
  ['/about/', 'About us'],
  ['/contact/', 'Contact'],
]
const lotImage = lot => h('img', {
  src: `https://images.unsplash.com/photo-${lot.image}?auto=format&fit=crop&w=960&q=80`,
  alt: lot.name,
})
const intro = (eyebrow, title, description) => [
  h('p', { class: 'saleroom-kicker' }, eyebrow),
  h('h1', title),
  h('p', { class: 'intro' }, description),
]
const locationList = () => h('ul', { class: 'saleroom-grid' }, locations.map(location =>
  h('li', { key: location.path }, [
    h('h2', location.name), h('p', location.service), link(location.path, 'Visit saleroom', 'text-link'),
  ]),
))
const catalogue = (items, prefix = '/auctions/') => h('ul', { class: 'saleroom-grid catalogue' }, items.map(lot =>
  h('li', { key: lot.slug }, [
    link(prefix + lot.slug + '/', [lotImage(lot), h('div', { class: 'lot-caption' }, [
      h('h3', lot.name), h('p', `Estimate ${lot.estimate}`),
    ])]),
  ]),
))
const view = (render) => defineComponent({ setup: () => render })
const Home = view(() => [
  h('section', { class: 'auction-hero' }, [
    h('div', [
      ...intro('Independent auctioneers', 'Remarkable objects. New stories.', 'Discover antiques, fine jewellery and design at Heritage Auctions.'),
      link('/auctions/', 'Explore the catalogue', 'auction-button'),
    ]),
    lotImage(lots[0]),
  ]),
  h('section', [h('h2', 'Highlights from the catalogue'), catalogue(lots)]),
])
const Auctions = view(() => [
  ...intro('The catalogue', 'Fine art, antiques & design', 'Browse our sample sale, from decorative interiors to watches and jewellery.'),
  catalogue(lots),
])
const Salerooms = view(() => [
  ...intro('Visit us', 'Our salerooms', 'Find viewing hours, the kinds of objects we handle and lots at each saleroom.'),
  locationList(),
])
const About = view(() => [
  ...intro('Heritage Auctions', 'About us', 'We’re a fictional independent auction house created for testing enquiries, valuations and saleroom routing.'),
  h('div', { class: 'saleroom-grid' }, [
    h('section', [h('h2', 'Buying with us'), h('p', 'Look through the catalogue, get in touch about condition and arrange to view a lot.'), link('/auctions/', 'Browse auctions', 'text-link')]),
    h('section', [h('h2', 'Selling with us'), h('p', 'Tell us what you’re selling and share a few photos to start a valuation enquiry.'), link('/salerooms/', 'Find a saleroom', 'text-link')]),
  ]),
])
const Contact = view(() => [
  ...intro('Get in touch', 'Contact Heritage Auctions', 'Ask the chatbot about a lot, viewing arrangements or a valuation. For saleroom-specific questions, choose the relevant page below.'),
  locationList(),
])
const saleroomView = location => view(() => [
  ...intro('Our salerooms', location.name, location.service),
  h('div', { class: 'saleroom-grid' }, [
    h('section', [h('h2', 'Viewing hours'), h('p', location.hours)]),
    h('section', [h('h2', 'Valuations and collection'), h('p', 'Ask the chatbot about bringing an item for valuation or arranging collection from this saleroom.')]),
  ]),
  h('section', [h('h2', 'Lots at this saleroom'), catalogue(location.lots, location.path.replace(/\/?$/, '/'))]),
])
const lotRoutes = (prefix, items, location) => items.map(lot => ({
  path: prefix.replace(/\/?$/, '/') + lot.slug + '/',
  component: view(() => h('section', { class: 'lot-detail' }, [
    lotImage(lot),
    h('div', [
      ...intro(location?.name || 'Fine art, antiques & design', lot.name, lot.story),
      h('p', { class: 'estimate' }, `Estimate ${lot.estimate}`),
      h('p', 'Ask the chatbot about the condition, viewing or collection of this lot.'),
      link(prefix, location ? 'Back to saleroom' : 'Back to catalogue', 'text-link'),
    ]),
  ])),
}))
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: Home },
    { path: '/auctions/', component: Auctions },
    { path: '/salerooms/', component: Salerooms },
    { path: '/about/', component: About },
    { path: '/contact/', component: Contact },
    ...lotRoutes('/auctions/', lots),
    ...locations.flatMap(location => [
      { path: location.path, component: saleroomView(location) },
      ...lotRoutes(location.path, location.lots, location),
    ]),
  ],
  scrollBehavior: (_to, _from, saved) => saved || { top: 0 },
})
const App = defineComponent({
  setup() {
    const route = useRoute()
    return () => [
      h('header', { class: 'auction-header' }, [
        link('/', 'Heritage Auctions', 'auction-brand'),
        h('nav', { class: 'saleroom-navigation', 'aria-label': 'Main navigation' },
          sections.map(([path, name]) => link(path, name))),
      ]),
      h('main', { class: 'saleroom-main' }, [h(RouterView)]),
      h('footer', { class: 'auction-footer' }, [
        h('strong', 'Heritage Auctions'),
        h('nav', { 'aria-label': 'Salerooms' }, locations.map(location => link(location.path, location.name))),
        h('p', { class: 'saleroom-route', 'aria-live': 'polite' }, ['Test page ', h('code', route.path)]),
      ]),
    ]
  },
})
const app = createApp(App).use(router)
router.isReady().then(() => app.mount(root))
