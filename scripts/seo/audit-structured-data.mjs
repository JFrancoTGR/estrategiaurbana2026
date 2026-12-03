/* Auditoría estructural del JSON-LD generado por el sitio corporativo EU.
 * No realiza peticiones de red ni sustituye un validador Schema.org.
 */
const COLLECTIONS = new Set([
  '/proyectos-en-venta/',
  '/proyectos-entregados/',
  '/socios-estrategicos/',
]);

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const asArray = (value) =>
  Array.isArray(value) ? value : value == null ? [] : [value];
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const types = (node) => asArray(node?.['@type']);
const hasType = (node, type) => types(node).includes(type);
const idOf = (node) => (isObject(node) ? node['@id'] : undefined);
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const unique = (values) => [...new Set(values)];
const normalizeText = (value) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();

function visit(value, callback) {
  if (Array.isArray(value)) {
    for (const item of value) visit(item, callback);
  } else if (isObject(value)) {
    callback(value);
    for (const child of Object.values(value)) visit(child, callback);
  }
}

function parseGraph(head, attrs, issue) {
  const scripts = [
    ...head.matchAll(
      /<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script\s*>/gi,
    ),
  ].filter(
    (match) =>
      (attrs(`<script${match[1]}>`).type ?? '').toLowerCase().trim() ===
      'application/ld+json',
  );
  const graph = [];
  for (const [index, match] of scripts.entries()) {
    try {
      // El contenido de script es texto RAW: no decodificar entidades HTML.
      const data = JSON.parse(match[2]);
      if (!isObject(data) || data['@context'] !== 'https://schema.org') {
        issue(`CONTEXT_INVALID:${index + 1}`);
      }
      if (!Array.isArray(data?.['@graph']) || !data['@graph'].length) {
        issue(`GRAPH_INVALID:${index + 1}`);
        continue;
      }
      for (const node of data['@graph']) {
        if (!isObject(node)) issue('NODE_INVALID');
        else graph.push(node);
      }
    } catch {
      issue(`INVALID_JSON:${index + 1}`);
    }
  }
  return { scripts: scripts.length, graph };
}

function collectHeadings(
  html,
  tag,
  className,
  attrs,
  decode,
  firstSpan = false,
) {
  const result = [];
  const re = new RegExp(
    `<${tag}\\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\\s\\S]*?)<\\/${tag}\\s*>`,
    'gi',
  );
  for (const match of html.matchAll(re)) {
    const a = attrs(`<${tag}${match[1]}>`);
    if (!(a.class ?? '').split(/\s+/).includes(className)) continue;
    const inner = firstSpan
      ? (match[2].match(/<span\b[^>]*>([\s\S]*?)<\/span\s*>/i)?.[1] ?? '')
      : match[2];
    result.push(normalizeText(decode(inner.replace(/<[^>]*>/g, ''))));
  }
  return result;
}

function collectCards(html, attribute, attrs) {
  return [
    ...html.matchAll(/<(?:div|article)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi),
  ].filter((match) => Object.hasOwn(attrs(match[0]), attribute)).length;
}

function pageKind(route) {
  if (route === '/') return 'home';
  if (COLLECTIONS.has(route)) return 'collection';
  if (/^\/proyectos\/[^/]+\/$/.test(route)) return 'project';
  if (/^\/zonas\/[^/]+\/$/.test(route)) return 'zone';
  return 'other';
}

function expectedBreadcrumb(route, canonical, main) {
  const site = new URL('/', canonical).href;
  const staticNames = {
    '/proyectos-en-venta/': 'Proyectos en Venta',
    '/proyectos-entregados/': 'Proyectos Entregados',
    '/socios-estrategicos/': 'Socios Estratégicos',
  };
  const items = [{ name: 'Inicio', item: site }];
  if (pageKind(route) === 'project')
    items.push({
      name: staticNames['/proyectos-en-venta/'],
      item: new URL('/proyectos-en-venta/', site).href,
    });
  items.push({ name: staticNames[route] ?? main?.name, item: canonical });
  return items;
}

/** pages: objetos del auditor general. htmlByRoute: Map de HTML original.
 * mode: production | staging | baseline. attrs y decode: utilidades del auditor general.
 */
export function auditStructuredData({
  pages,
  htmlByRoute,
  site,
  mode,
  attrs,
  decode,
}) {
  const publicPages = pages.filter((p) => !p.excluded);
  const routeSet = new Set(publicPages.map((p) => p.expectedCanonical));
  const origin = new URL(site).origin;
  const records = new Map();
  const index = new Map();
  const topIndex = new Map();
  const references = [];
  const siteIssues = [];
  const typeCounts = {};
  const pageCoverage = {};
  let listItems = 0;
  let visualChecks = 0;
  let geographicRelations = 0;
  let checkedReferences = 0;

  const issueFor = (page, code) => {
    const issue = `JSONLD:${code}`;
    if (!page.issues.includes(issue)) page.issues.push(issue);
  };
  const internalUrl = (value, allowFragment = true) => {
    try {
      const url = new URL(value);
      return (
        typeof value === 'string' &&
        url.origin === origin &&
        !url.username &&
        !url.password &&
        !url.search &&
        (allowFragment || !url.hash)
      );
    } catch {
      return false;
    }
  };
  const checkPageUrl = (page, value, label) => {
    if (!internalUrl(value, false) || !routeSet.has(value))
      issueFor(page, `PAGE_URL_INVALID:${label}:${String(value)}`);
  };
  const addIndex = (map, id, entry) => {
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(entry);
  };
  const getTop = (id) => topIndex.get(id)?.[0]?.node;

  // Primera pasada: extraer documentos e indexar todas las definiciones.
  for (const page of publicPages) {
    const html = htmlByRoute.get(page.route) ?? '';
    const head = (
      html.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1] ?? ''
    ).replace(/<!--(?:[\s\S]*?)-->/g, '');
    const issue = (code) => issueFor(page, code);
    const { scripts, graph } = parseGraph(head, attrs, issue);
    const productionExpected =
      mode === 'production' ||
      (mode === 'baseline' &&
        page.values.canonical === page.expectedCanonical &&
        !page.noindex);
    const stagingExpected = mode === 'staging';
    const record = {
      page,
      graph,
      scripts,
      productionExpected,
      stagingExpected,
      html,
      kind: pageKind(page.route),
    };
    records.set(page.route, record);
    page.structuredData = {
      scripts,
      nodeCount: graph.length,
      topLevelTypes: graph.flatMap(types),
      ids: graph.map(idOf).filter(isText),
      itemLists: [],
    };
    if (stagingExpected && scripts) issue('STAGING_JSONLD_PRESENT');
    if (productionExpected && scripts !== 1)
      issue(`SCRIPT_COUNT_EXPECTED_1:${scripts}`);
    if (!productionExpected && !scripts) continue;
    if (stagingExpected) continue;
    const localTopIds = new Set();
    for (const node of graph) {
      const id = idOf(node);
      if (!isText(id) || !types(node).length)
        issue('TOP_LEVEL_ID_OR_TYPE_MISSING');
      if (isText(id)) {
        if (localTopIds.has(id)) issue(`DUPLICATE_TOP_LEVEL_ID:${id}`);
        localTopIds.add(id);
        addIndex(topIndex, id, { page, node });
      }
    }
    const seenTypes = new Set();
    for (const root of graph)
      visit(root, (node) => {
        for (const type of types(node)) {
          if (!isText(type)) {
            issue('TYPE_INVALID');
            continue;
          }
          typeCounts[type] = (typeCounts[type] ?? 0) + 1;
          seenTypes.add(type);
        }
        const id = idOf(node);
        if (Object.hasOwn(node, '@id')) {
          if (!internalUrl(id)) issue(`ID_DOMAIN_INVALID:${String(id)}`);
          else if (!routeSet.has(new URL(id).href.split('#')[0]))
            issue(`ID_PAGE_MISSING:${id}`);
          if (isText(id)) {
            if (types(node).length) addIndex(index, id, { page, node });
            else references.push({ page, id });
          }
        }
        if (Object.hasOwn(node, 'url') && !hasType(node, 'ImageObject'))
          checkPageUrl(page, node.url, 'url');
        if (Object.hasOwn(node, 'item') && typeof node.item === 'string')
          checkPageUrl(page, node.item, 'item');
        if (hasType(node, 'ImageObject') || Object.hasOwn(node, 'image')) {
          const imageUrl = hasType(node, 'ImageObject') ? node.url : node.image;
          if (typeof imageUrl === 'string' && !internalUrl(imageUrl, false))
            issue(`IMAGE_DOMAIN_INVALID:${imageUrl}`);
        }
      });
    for (const type of seenTypes)
      pageCoverage[type] = (pageCoverage[type] ?? 0) + 1;
  }

  for (const [id, entries] of index) {
    const typed = unique(entries.flatMap(({ node }) => types(node)));
    const names = unique(
      entries.map(({ node }) => normalizeText(node.name)).filter(Boolean),
    );
    const urls = unique(entries.map(({ node }) => node.url).filter(isText));
    if (typed.length > 1 || names.length > 1 || urls.length > 1) {
      for (const { page } of entries)
        issueFor(page, `CONFLICTING_ID_DEFINITION:${id}`);
    }
  }
  for (const [id, entries] of topIndex) {
    if (unique(entries.map(({ page }) => page.route)).length > 1) {
      for (const { page } of entries)
        issueFor(page, `DUPLICATE_TOP_LEVEL_ACROSS_PAGES:${id}`);
    }
  }
  for (const { page, id } of references) {
    checkedReferences++;
    if (!index.has(id)) issueFor(page, `UNRESOLVED_REFERENCE:${id}`);
  }

  // Segunda pasada: comprobar el contrato de cada plantilla.
  for (const record of records.values()) {
    const { page, graph, kind, scripts, productionExpected, stagingExpected } =
      record;
    const html = record.html
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
    if (stagingExpected || (!productionExpected && !scripts)) continue;
    const issue = (code) => issueFor(page, code);
    const canonical = page.expectedCanonical;
    const byType = (type) => graph.filter((node) => hasType(node, type));
    const one = (type, required = true) => {
      const nodes = byType(type);
      if (nodes.length !== (required ? 1 : 0))
        issue(`EXPECTED_${required ? 'ONE' : 'ZERO'}:${type}:${nodes.length}`);
      return nodes[0];
    };
    const requireId = (node, id, label) => {
      if (idOf(node) !== id)
        issue(`ID_MISMATCH:${label}:${String(idOf(node))}`);
    };
    const pageType = kind === 'collection' ? 'CollectionPage' : 'WebPage';
    const web = one(pageType);
    one(pageType === 'WebPage' ? 'CollectionPage' : 'WebPage', false);
    const organizationId = `${new URL('/', site).href}#organization`;
    const websiteId = `${new URL('/', site).href}#website`;
    const organization = one('Organization', kind === 'home');
    const website = one('WebSite', kind === 'home');
    if (kind === 'home') {
      requireId(organization, organizationId, 'Organization');
      requireId(website, websiteId, 'WebSite');
      if (idOf(website?.publisher) !== organizationId)
        issue('WEBSITE_PUBLISHER_MISMATCH');
    }
    if (web) {
      requireId(web, `${canonical}#webpage`, pageType);
      if (web.url !== canonical) issue('WEBPAGE_URL_MISMATCH');
      if (
        normalizeText(web.name) !== normalizeText(page.values.title) ||
        normalizeText(web.description) !==
          normalizeText(page.values.description)
      )
        issue('WEBPAGE_METADATA_MISMATCH');
      if (idOf(web.isPartOf) !== websiteId) issue('WEBPAGE_WEBSITE_MISMATCH');
      if (idOf(web.publisher) !== organizationId)
        issue('WEBPAGE_PUBLISHER_MISMATCH');
    }
    const main =
      kind === 'home'
        ? organization
        : kind === 'project'
          ? one('ApartmentComplex')
          : kind === 'zone'
            ? one('Place')
            : kind === 'collection'
              ? byType('ItemList')[0]
              : undefined;
    if (['home', 'project', 'zone', 'collection'].includes(kind)) {
      const expected =
        kind === 'home'
          ? organizationId
          : `${canonical}#${kind === 'project' ? 'project' : kind === 'zone' ? 'place' : 'itemlist'}`;
      requireId(main, expected, 'mainEntity');
      if (idOf(web?.mainEntity) !== expected) issue('MAIN_ENTITY_MISMATCH');
      if (!getTop(expected)) issue(`MAIN_ENTITY_MISSING:${expected}`);
    }
    if (kind === 'project' || kind === 'zone') {
      if (idOf(main?.mainEntityOfPage) !== `${canonical}#webpage`)
        issue('MAIN_ENTITY_OF_PAGE_MISMATCH');
      if (main?.url !== canonical || !isText(main?.name))
        issue('MAIN_ENTITY_IDENTITY_INVALID');
    }
    const breadcrumb = one('BreadcrumbList', kind !== 'home');
    if (kind === 'home' && web?.breadcrumb !== undefined)
      issue('HOME_BREADCRUMB_UNEXPECTED');
    if (breadcrumb) {
      requireId(breadcrumb, `${canonical}#breadcrumb`, 'BreadcrumbList');
      if (idOf(web?.breadcrumb) !== idOf(breadcrumb))
        issue('BREADCRUMB_REFERENCE_MISMATCH');
      const items = breadcrumb.itemListElement;
      const expected = expectedBreadcrumb(page.route, canonical, main);
      if (!Array.isArray(items) || items.length < 2)
        issue('BREADCRUMB_ITEMS_INVALID');
      else {
        if (kind !== 'other' && items.length !== expected.length)
          issue('BREADCRUMB_LENGTH_MISMATCH');
        items.forEach((item, i) => {
          if (
            !hasType(item, 'ListItem') ||
            item?.position !== i + 1 ||
            !isText(item?.name)
          )
            issue(`BREADCRUMB_ITEM_INVALID:${i + 1}`);
          checkPageUrl(page, item?.item, `breadcrumb:${i + 1}`);
          if (
            kind !== 'other' &&
            expected[i] &&
            (item?.item !== expected[i].item ||
              normalizeText(item?.name) !== normalizeText(expected[i].name))
          )
            issue(`BREADCRUMB_PATH_MISMATCH:${i + 1}`);
        });
      }
    }
    let names;
    let cardCount;
    if (page.route === '/proyectos-en-venta/' || kind === 'zone') {
      names = collectHeadings(html, 'h3', 'project-card__title', attrs, decode);
      if (kind === 'collection')
        cardCount = collectCards(html, 'data-project-card', attrs);
      else cardCount = names.length;
    } else if (page.route === '/proyectos-entregados/') {
      names = collectHeadings(
        html,
        'h3',
        'delivered-project-card__title',
        attrs,
        decode,
      );
      cardCount = collectCards(html, 'data-delivered-project-card', attrs);
    } else if (page.route === '/socios-estrategicos/') {
      names = collectHeadings(
        html,
        'h2',
        'partner-profile-card__title',
        attrs,
        decode,
        true,
      );
      cardCount = collectCards(html, 'data-partner-card', attrs);
    }
    const lists = byType('ItemList');
    const expectsList =
      kind === 'collection' || (kind === 'zone' && names?.length > 0);
    if (lists.length !== (expectsList ? 1 : 0))
      issue(`ITEMLIST_COUNT_MISMATCH:${lists.length}`);
    if (names) {
      visualChecks++;
      if (names.length !== cardCount)
        issue(`VISUAL_CARD_COUNT_MISMATCH:${cardCount}:${names.length}`);
      if (kind === 'collection' && !names.length)
        issue('VISUAL_COLLECTION_EMPTY');
    }
    if (kind === 'zone') {
      if (expectsList && idOf(web?.mentions) !== `${canonical}#itemlist`)
        issue('ZONE_ITEMLIST_MENTIONS_MISSING');
      if (!expectsList && web?.mentions !== undefined)
        issue('ZONE_ITEMLIST_MENTIONS_UNEXPECTED');
    }
    for (const list of lists) {
      requireId(list, `${canonical}#itemlist`, 'ItemList');
      const items = list.itemListElement;
      if (!Array.isArray(items)) {
        issue('ITEMLIST_ITEMS_INVALID');
        continue;
      }
      listItems += items.length;
      if (
        !Number.isInteger(list.numberOfItems) ||
        list.numberOfItems !== items.length
      )
        issue('ITEMLIST_NUMBER_MISMATCH');
      const actualNames = [];
      const memberIds = new Set();
      items.forEach((entry, i) => {
        const member = entry?.item;
        if (
          !hasType(entry, 'ListItem') ||
          entry?.position !== i + 1 ||
          !isObject(member) ||
          !isText(member?.name)
        )
          issue(`ITEMLIST_ITEM_INVALID:${i + 1}`);
        actualNames.push(normalizeText(member?.name));
        const memberId = idOf(member);
        if (memberId) {
          if (memberIds.has(memberId))
            issue(`ITEMLIST_DUPLICATE_MEMBER:${memberId}`);
          memberIds.add(memberId);
        }
        if (page.route === '/socios-estrategicos/') {
          if (
            !hasType(member, 'Person') ||
            !isText(member?.knowsAbout) ||
            !isText(memberId) ||
            !memberId.startsWith(`${canonical}#partner-`)
          )
            issue(`PARTNER_INVALID:${i + 1}`);
        } else {
          const allowed =
            page.route === '/proyectos-entregados/'
              ? ['Place', 'ApartmentComplex']
              : ['ApartmentComplex'];
          if (!allowed.some((type) => hasType(member, type)))
            issue(`PROJECT_MEMBER_TYPE_INVALID:${i + 1}`);
          if (memberId || member?.url) {
            if (
              !isText(member?.url) ||
              memberId !== `${member.url}#project` ||
              !hasType(getTop(memberId), 'ApartmentComplex')
            )
              issue(`PROJECT_MEMBER_REFERENCE_INVALID:${i + 1}`);
          } else if (page.route !== '/proyectos-entregados/')
            issue(`COMMERCIAL_PROJECT_DETAIL_MISSING:${i + 1}`);
        }
      });
      if (names && !equal(actualNames, names))
        issue('ITEMLIST_VISUAL_ORDER_OR_NAME_MISMATCH');
      page.structuredData.itemLists.push({
        id: idOf(list),
        declared: list.numberOfItems,
        actual: items.length,
        visual: names?.length ?? null,
        visualOrderMatches: names ? equal(actualNames, names) : null,
      });
    }
  }

  // Relaciones geográficas: solo entidades con páginas públicas, en ambas direcciones.
  for (const {
    page,
    kind,
    graph,
    productionExpected,
    stagingExpected,
  } of records.values()) {
    if (stagingExpected || (!productionExpected && !graph.length)) continue;
    const issue = (code) => issueFor(page, code);
    if (kind === 'project') {
      const project = graph.find((node) => hasType(node, 'ApartmentComplex'));
      if (project?.containedInPlace !== undefined) {
        const zoneId = idOf(project.containedInPlace);
        const zone = getTop(zoneId);
        geographicRelations++;
        if (
          !hasType(zone, 'Place') ||
          !isText(zoneId) ||
          !zoneId.endsWith('#place') ||
          !asArray(zone?.containsPlace).some(
            (ref) => idOf(ref) === idOf(project),
          )
        )
          issue(`GEOGRAPHIC_INVERSE_MISSING:${String(zoneId)}`);
      }
    }
    if (kind === 'zone') {
      const zone = graph.find((node) => hasType(node, 'Place'));
      const ids = asArray(zone?.containsPlace).map(idOf);
      if (ids.length !== unique(ids).length)
        issue('GEOGRAPHIC_DUPLICATE_PROJECT');
      for (const id of ids) {
        const project = getTop(id);
        if (
          !hasType(project, 'ApartmentComplex') ||
          idOf(project?.containedInPlace) !== idOf(zone)
        )
          issue(`GEOGRAPHIC_INVERSE_MISSING:${String(id)}`);
      }
      // Cada proyecto comercial de una zona debe apuntar a esa misma zona.
      for (const list of graph.filter((node) => hasType(node, 'ItemList'))) {
        for (const entry of asArray(list.itemListElement)) {
          const project = getTop(idOf(entry?.item));
          if (project && idOf(project.containedInPlace) !== idOf(zone))
            issue(`ZONE_COMMERCIAL_MARKET_OR_ZONE_MISMATCH:${idOf(project)}`);
        }
      }
    }
  }
  return {
    pagesWithJsonLd: [...records.values()].filter((r) => r.scripts > 0).length,
    pagesExpectedJsonLd: [...records.values()].filter(
      (r) => r.productionExpected,
    ).length,
    pagesWithIssues: publicPages.filter((p) =>
      p.issues.some((i) => i.startsWith('JSONLD:')),
    ).length,
    topLevelEntities: [...topIndex.values()].reduce(
      (n, entries) => n + entries.length,
      0,
    ),
    uniqueEntityIds: index.size,
    referencesChecked: checkedReferences,
    geographicRelations,
    listItems,
    visualChecks,
    typeCounts,
    pageCoverage,
    siteIssues,
  };
}
