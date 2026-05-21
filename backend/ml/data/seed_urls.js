const splitForIndex = (index) => {
  const slot = index % 10;
  if (slot === 8) {
    return "validation";
  }
  if (slot === 9) {
    return "test";
  }
  return "train";
};

const buildUrl = (baseUrl, pathname = "/") => new URL(pathname, baseUrl).toString();

const groupedSeeds = {
  docs: [
    "https://developer.mozilla.org",
    "https://react.dev",
    "https://nodejs.org",
    "https://www.python.org",
    "https://docs.github.com",
    "https://git-scm.com",
    "https://kubernetes.io",
    "https://tailwindcss.com",
    "https://vite.dev",
    "https://www.typescriptlang.org",
    "https://www.npmjs.com",
    "https://pypi.org",
    "https://getbootstrap.com",
    "https://expressjs.com",
    "https://nextjs.org",
    "https://nuxt.com",
    "https://svelte.dev",
    "https://vuejs.org",
    "https://angular.dev",
    "https://jquery.com",
    "https://www.postgresql.org",
    "https://www.mongodb.com",
    "https://redis.io",
    "https://nginx.org",
    "https://httpd.apache.org",
    "https://www.djangoproject.com",
    "https://flask.palletsprojects.com",
    "https://fastapi.tiangolo.com",
    "https://scikit-learn.org",
    "https://pandas.pydata.org",
    "https://numpy.org",
    "https://pytorch.org",
    "https://www.tensorflow.org",
    "https://go.dev",
    "https://www.rust-lang.org",
    "https://developer.chrome.com",
    "https://web.dev",
    "https://docs.docker.com"
  ],
  universities: [
    "https://www.mit.edu",
    "https://www.stanford.edu",
    "https://www.harvard.edu",
    "https://www.yale.edu",
    "https://www.princeton.edu",
    "https://www.columbia.edu",
    "https://www.cornell.edu",
    "https://duke.edu",
    "https://www.brown.edu",
    "https://www.upenn.edu",
    "https://www.ucla.edu",
    "https://www.berkeley.edu",
    "https://www.cmu.edu",
    "https://www.gatech.edu",
    "https://umich.edu",
    "https://illinois.edu",
    "https://www.usc.edu",
    "https://www.washington.edu",
    "https://www.northwestern.edu",
    "https://www.nyu.edu",
    "https://www.utexas.edu",
    "https://www.asu.edu",
    "https://www.purdue.edu",
    "https://www.osu.edu",
    "https://www.rutgers.edu",
    "https://www.ufl.edu",
    "https://ucsd.edu",
    "https://www.ox.ac.uk",
    "https://www.cam.ac.uk",
    "https://ethz.ch"
  ],
  government: [
    "https://www.usa.gov",
    "https://www.irs.gov",
    "https://www.nasa.gov",
    "https://www.nih.gov",
    "https://www.noaa.gov",
    "https://www.cdc.gov",
    "https://www.fda.gov",
    "https://www.sec.gov",
    "https://www.census.gov",
    "https://www.data.gov",
    "https://www.whitehouse.gov",
    "https://www.congress.gov",
    "https://www.benefits.gov",
    "https://www.cms.gov",
    "https://www.weather.gov",
    "https://www.energy.gov",
    "https://www.justice.gov",
    "https://www.state.gov",
    "https://home.treasury.gov",
    "https://www.usda.gov",
    "https://www.nps.gov",
    "https://www.loc.gov",
    "https://www.ed.gov",
    "https://www.transportation.gov",
    "https://www.faa.gov",
    "https://www.ftc.gov",
    "https://www.sba.gov",
    "https://www.va.gov",
    "https://www.epa.gov",
    "https://www.usgs.gov"
  ],
  news: [
    "https://www.nytimes.com",
    "https://www.reuters.com",
    "https://apnews.com",
    "https://www.bbc.com",
    "https://www.theguardian.com",
    "https://www.npr.org",
    "https://www.aljazeera.com",
    "https://www.bloomberg.com",
    "https://www.cnbc.com",
    "https://www.wsj.com",
    "https://www.washingtonpost.com",
    "https://www.latimes.com",
    "https://www.foxnews.com",
    "https://abcnews.go.com",
    "https://www.cbsnews.com",
    "https://www.nbcnews.com",
    "https://www.politico.com",
    "https://www.axios.com",
    "https://time.com",
    "https://www.economist.com",
    "https://www.newsweek.com",
    "https://www.usatoday.com",
    "https://www.huffpost.com",
    "https://www.theatlantic.com",
    "https://www.marketwatch.com"
  ],
  commerce: [
    "https://www.amazon.com",
    "https://www.walmart.com",
    "https://www.target.com",
    "https://www.bestbuy.com",
    "https://www.costco.com",
    "https://www.ebay.com",
    "https://www.etsy.com",
    "https://www.ikea.com",
    "https://www.homedepot.com",
    "https://www.lowes.com",
    "https://www.macys.com",
    "https://www.nordstrom.com",
    "https://www.sephora.com",
    "https://www.ulta.com",
    "https://www.cvs.com",
    "https://www.walgreens.com",
    "https://www.kroger.com",
    "https://www.wayfair.com",
    "https://www.gap.com",
    "https://www.nike.com",
    "https://www.adidas.com",
    "https://www.zara.com",
    "https://www.uniqlo.com",
    "https://www2.hm.com",
    "https://www.chewy.com"
  ],
  healthcare: [
    "https://www.mayoclinic.org",
    "https://my.clevelandclinic.org",
    "https://www.webmd.com",
    "https://medlineplus.gov",
    "https://www.hopkinsmedicine.org",
    "https://www.massgeneral.org",
    "https://www.who.int",
    "https://www.aafp.org",
    "https://www.cancer.org",
    "https://www.heart.org",
    "https://kidshealth.org",
    "https://www.healthline.com",
    "https://www.mountsinai.org",
    "https://www.ucsfhealth.org",
    "https://www.cigna.com",
    "https://www.uhc.com",
    "https://healthy.kaiserpermanente.org",
    "https://www.aetna.com",
    "https://www.bluecrossnc.com",
    "https://www.stjude.org"
  ],
  nonprofits: [
    "https://www.wikipedia.org",
    "https://www.mozilla.org",
    "https://www.eff.org",
    "https://archive.org",
    "https://www.redcross.org",
    "https://www.unicef.org",
    "https://www.worldwildlife.org",
    "https://www.doctorswithoutborders.org",
    "https://www.salvationarmyusa.org",
    "https://www.charitywater.org",
    "https://www.khanacademy.org",
    "https://creativecommons.org",
    "https://www.aclu.org",
    "https://www.amnesty.org",
    "https://www.greenpeace.org",
    "https://www.nature.org",
    "https://www.feedingamerica.org",
    "https://www.ted.com",
    "https://www.sierraclub.org",
    "https://www.habitat.org"
  ],
  companies: [
    "https://www.microsoft.com",
    "https://www.apple.com",
    "https://www.google.com",
    "https://openai.com",
    "https://www.cloudflare.com",
    "https://www.adobe.com",
    "https://www.salesforce.com",
    "https://slack.com",
    "https://zoom.us",
    "https://stripe.com",
    "https://www.shopify.com",
    "https://www.atlassian.com",
    "https://www.oracle.com",
    "https://www.ibm.com",
    "https://www.intel.com",
    "https://www.amd.com",
    "https://www.nvidia.com",
    "https://www.cisco.com",
    "https://www.hp.com",
    "https://www.dell.com",
    "https://www.dropbox.com",
    "https://www.box.com",
    "https://www.airbnb.com",
    "https://www.uber.com",
    "https://www.lyft.com",
    "https://www.netflix.com",
    "https://www.spotify.com",
    "https://www.paypal.com",
    "https://usa.visa.com",
    "https://www.mastercard.us"
  ]
};

const tagsByCategory = {
  commerce: ["public", "retail", "homepage"],
  companies: ["public", "company", "homepage"],
  docs: ["public", "docs", "homepage"],
  government: ["public", "government", "homepage"],
  healthcare: ["public", "health", "homepage"],
  news: ["public", "news", "homepage"],
  nonprofits: ["public", "nonprofit", "homepage"],
  universities: ["public", "education", "homepage"]
};

const pathVariantsByCategory = {
  commerce: [
    { label: "home", pathname: "/" },
    { label: "about", pathname: "/about" },
    { label: "help", pathname: "/help" },
    { label: "contact", pathname: "/contact" },
    { label: "new-arrivals", pathname: "/new-arrivals" }
  ],
  companies: [
    { label: "home", pathname: "/" },
    { label: "about", pathname: "/about" },
    { label: "products", pathname: "/products" },
    { label: "careers", pathname: "/careers" },
    { label: "newsroom", pathname: "/newsroom" }
  ],
  docs: [
    { label: "home", pathname: "/" },
    { label: "docs", pathname: "/docs" },
    { label: "learn", pathname: "/learn" },
    { label: "blog", pathname: "/blog" },
    { label: "about", pathname: "/about" }
  ],
  government: [
    { label: "home", pathname: "/" },
    { label: "about", pathname: "/about" },
    { label: "news", pathname: "/news" },
    { label: "contact", pathname: "/contact" },
    { label: "services", pathname: "/services" }
  ],
  healthcare: [
    { label: "home", pathname: "/" },
    { label: "about", pathname: "/about" },
    { label: "services", pathname: "/services" },
    { label: "locations", pathname: "/locations" },
    { label: "contact", pathname: "/contact" }
  ],
  news: [
    { label: "home", pathname: "/" },
    { label: "world", pathname: "/world" },
    { label: "business", pathname: "/business" },
    { label: "technology", pathname: "/technology" },
    { label: "about", pathname: "/about" }
  ],
  nonprofits: [
    { label: "home", pathname: "/" },
    { label: "about", pathname: "/about" },
    { label: "programs", pathname: "/programs" },
    { label: "news", pathname: "/news" },
    { label: "contact", pathname: "/contact" }
  ],
  universities: [
    { label: "home", pathname: "/" },
    { label: "about", pathname: "/about" },
    { label: "academics", pathname: "/academics" },
    { label: "admissions", pathname: "/admissions" },
    { label: "research", pathname: "/research" }
  ]
};

const seeds = Object.entries(groupedSeeds).flatMap(([category, urls]) =>
  urls.flatMap((rootUrl, index) =>
    (pathVariantsByCategory[category] || [{ label: "home", pathname: "/" }]).map((variant) => ({
      category,
      metadata: {
        baseUrl: rootUrl,
        pathLabel: variant.label,
        pathTemplate: variant.pathname,
        seedSource: "curated_public_catalog_v2",
        tags: [...(tagsByCategory[category] || ["public", "homepage"]), variant.label]
      },
      split: splitForIndex(index),
      sourceType: "public_clean",
      url: buildUrl(rootUrl, variant.pathname)
    }))
  )
);

module.exports = seeds;
