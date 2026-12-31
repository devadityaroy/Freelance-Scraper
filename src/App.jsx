import { createPortal } from "react-dom";
import React, { useMemo, useState, useRef } from "react";
import {
  Copy,
  Compass,
  Bookmark,
  Settings2,
  Radio,
  Settings as Gear,
  ArrowUpRight,
  MapPin,
  Search,
  ChevronDown,
  Store,
  Layers,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Globe,
  Star,
  ExternalLink,
  Phone,
  Mail,
  CalendarDays,
  Palette,
  ShoppingBag,
  Workflow,
  Share2,
  GlobeLock,
  ArrowDownWideNarrow,
  Download,
  LoaderCircle,
  Utensils,
  Dumbbell,
  Scissors,
  CakeSlice,
  Stethoscope,
  Coffee,
  BedDouble,
  X,
  Check,
} from "lucide-react";
import {
  matches,
  categories,
  services,
  opportunities,
  liveSearch,
  phoneURL,
  pastedLeads,
  mapPlan,
  mapBatch,
  mergeListings,
  isChennai,
  checkMapContact,
  google,
  requestQuery,
  maps,
} from "./leads.mjs";
import {
  Modal,
  Link,
  BookmarkButton,
  Details,
  Settings,
  download,
} from "./Details.jsx";
import data from "./directory.json";
import { directory, directoryDate } from "./search.mjs";
import GlobeArt from "./Globe.jsx";
const types = [
  Utensils,
  Dumbbell,
  Scissors,
  CakeSlice,
  ShoppingBag,
  Stethoscope,
  Coffee,
  BedDouble,
  Store,
];
const icons = [
  Globe,
  Layers,
  Share2,
  Palette,
  CalendarDays,
  Search,
  Workflow,
  ShoppingBag,
];
const emptyFilters = {
  phone: false,
  email: false,
  stars: 0,
  missing: false,
  query: "",
};
function read(k, f) {
  try {
    return JSON.parse(localStorage.getItem("scout." + k)) ?? f;
  } catch {
    return f;
  }
}
function Choice({ icon: Icon, label, value, options, onChange, classes = "" }) {
  return (
    <label className={"choice " + classes}>
      {Icon && <Icon />}
      <span>{options.find(([v]) => v === value)?.[1]}</span>
      <ChevronDown />
      <select
        aria-label={label}
        value={value}
        onChange={(e) =>
          onChange(typeof value === "number" ? +e.target.value : e.target.value)
        }
      >
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
}
function Chip({ i }) {
  const Icon = icons[i];
  return (
    <span className={"chip c" + i}>
      <Icon />
      {i === 0 ? "No website listed" : services[i]}
    </span>
  );
}
function PasteListings({ loc, cat, manual, close, accept }) {
  const [text, setText] = useState("");
  const leads = pastedLeads(text, loc, cat);
  return (
    <Modal label="Import listings" close={close}>
      <div className="settings paste">
        <h2>Paste Google Maps results</h2>
        <p>
          <Link url={manual} className="text">
            Open Google Maps <ExternalLink />
          </Link>{" "}
          and copy the visible listings, including names, ratings and phone
          numbers. You can also paste one business per block with a blank line
          between them.
        </p>
        <textarea
          autoFocus
          rows={6}
          aria-label="Copied listings"
          value={text}
          maxLength={120000}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            "Business name\n4.5 (120)\nRestaurant · Street name\nOpen · Phone number"
          }
        />
        <p>
          {leads.length} listings · {leads.filter((b) => b.phone).length} with
          phone numbers
        </p>
        <div className="checks">
          {leads.map((b) => (
            <div key={b.id}>
              {b.name}
              <span>{b.phone || "No number found"}</span>
            </div>
          ))}
        </div>
        <button
          disabled={!leads.length}
          className="primary full"
          onClick={() => accept(leads)}
        >
          Import listings
        </button>
      </div>
    </Modal>
  );
}
function Lead({ b, active, toggle, open, index, service, notify }) {
  const Cat = types[b.cat],
    tags = opportunities(b);
  if (tags.includes(service))
    tags.unshift(...tags.splice(tags.indexOf(service), 1));
  return (
    <article
      style={{ animationDelay: Math.min(index, 8) * 45 + "ms" }}
      className={"card " + (b.post ? "post" : "")}
      onClick={open}
    >
      {b.post ? (
        <div className="postHead">
          <span className="line">
            <Radio />
            {b.author}
          </span>
          <span>{b.date || "Undated"}</span>
        </div>
      ) : (
        <div className="photo">
          <img
            loading={index < 6 ? "eager" : "lazy"}
            src={window.images[b.cat]}
            title="Illustrative category photo"
            alt=""
          />
          <span
            className="cat"
            title={b.inferred ? "Estimated from the business name" : b.kind}
          >
            <Cat />
            {categories[b.cat]}
            {b.inferred ? " · AI" : ""}
          </span>
        </div>
      )}
      <BookmarkButton active={active} toggle={toggle} />
      <div className="info">
        <div className="title">
          <button
            onClick={(e) => {
              e.stopPropagation();
              open();
            }}
          >
            {b.name}
          </button>
          {b.rating > 0 ? (
            <span className="rating" title={b.reviews + " reviews"}>
              <Star fill="currentColor" />
              {Number(b.rating).toFixed(1)}
            </span>
          ) : (
            <ArrowUpRight />
          )}
        </div>
        {b.post ? (
          <p>{b.summary}</p>
        ) : (
          <div className="location">
            <MapPin />
            <span>{b.provider === "Google Maps" ? b.address : b.area}</span>
          </div>
        )}
        {!b.post && (
          <div className="directPhone">
            {b.phone ? (
              <>
                <a href={phoneURL(b)} onClick={(e) => e.stopPropagation()}>
                  <Phone />
                  {b.phone}
                </a>
                <button
                  title="Copy phone number"
                  aria-label={"Copy phone for " + b.name}
                  onClick={async (e) => {
                    e.stopPropagation();
                    try {
                      await navigator.clipboard.writeText(b.phone);
                      notify("Number copied");
                    } catch {
                      notify("Select the number to copy it.");
                    }
                  }}
                >
                  <Copy />
                </button>
              </>
            ) : (
              <Link url={maps(b)} onClick={(e) => e.stopPropagation()}>
                <Phone />
                Check on Google Maps <ArrowUpRight />
              </Link>
            )}
          </div>
        )}
        <div className="tags">
          {b.post ? (
            <>
              <span className="chip c1">{services[b.service]}</span>
              <Link url={b.source} onClick={(e) => e.stopPropagation()}>
                Source <ArrowUpRight />
              </Link>
            </>
          ) : (
            <>
              {tags.slice(0, 2).map((v) => (
                <Chip key={v} i={v} />
              ))}
              <ArrowUpRight className="more" />
            </>
          )}
        </div>
      </div>
    </article>
  );
}
function exportRows(rows) {
  const csv = [
    [
      "Name",
      "Category",
      "Business type",
      "Address",
      "Phone",
      "Phone source",
      "Email",
      "Email source",
      "Website",
      "Services",
      "Source",
      "Rating",
      "Reviews",
      "Hours",
      "Latitude",
      "Longitude",
      "Attribution",
      "Additional source",
      "Category inferred",
      "Social profile",
    ],
    ...rows.map((b) => [
      b.name,
      b.post ? "Request" : categories[b.cat],
      b.kind,
      b.address || b.area,
      b.phone,
      b.manualPhone
        ? "Manually entered"
        : b.phoneSource || (b.phone ? b.source || maps(b) : ""),
      b.email,
      b.emailSource || (b.email ? b.source : ""),
      b.website,
      opportunities(b)
        .map((i) => services[i])
        .join(" / "),
      b.source || maps(b),
      b.rating || "",
      b.reviews || "",
      b.hours,
      b.lat,
      b.lon,
      [
        b.provider === "OpenStreetMap" &&
          "© OpenStreetMap contributors · ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/",
        (b.provider === "Overture Maps" ||
          b.otherSource?.includes("overturemaps.org")) &&
          "Overture Maps Foundation · https://docs.overturemaps.org/attribution/#places",
      ]
        .filter(Boolean)
        .join(" · "),
      b.otherSource,
      b.inferred ? "Yes" : "",
      b.social,
    ]),
  ]
    .map((row) =>
      row
        .map(
          (x) =>
            '"' +
            String(x ?? "")
              .replace(/^[\s]*[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  download("\ufeff" + csv, "text/csv", "scout-leads.csv");
}
function ResultsPage({ rows, children, top }) {
  const [index, setIndex] = useState(0);
  const size = 36;
  const last = Math.ceil(rows.length / size) - 1;
  const current = Math.min(last, index);
  const first = size * current;
  function move(next) {
    setIndex(next);
    top.current?.scrollIntoView({ block: "start" });
  }
  return (
    <>
      {children(rows.slice(first, first + size))}
      {last > 0 && (
        <div className="load pagination">
          <button
            className="secondary"
            disabled={!current}
            onClick={() => move(current - 1)}
          >
            Previous
          </button>
          <span>
            {first + 1}–{Math.min(first + size, rows.length)} of{" "}
            {rows.length.toLocaleString("en-US")}
          </span>
          <button
            className="secondary"
            disabled={current === last}
            onClick={() => move(current + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}

export function App() {
  const [tab, setTab] = useState("Discover"),
    [saved, setSaved] = useState(() => read("saved", [])),
    [profile, setProfile] = useState(() =>
      read("profile", { name: "Aiswarya", agency: "Aavirra Visuals" }),
    );
  const local = !!globalThis.scoutProxy;
  const [paste, setPaste] = useState(false);
  const worker = useRef(null);
  const [scan, setScan] = useState(null);
  const [mode, setMode] = useState("Local AI"),
    [cat, setCat] = useState(-1),
    [service, setService] = useState(-1);
  const [loc, setLoc] = useState("Chennai, India"),
    [applied, setApplied] = useState("Chennai, India"),
    [keywords, setKeywords] = useState("");
  const [layout, setLayout] = useState("grid"),
    [filters, setFilters] = useState(emptyFilters),
    [filterOpen, setFilterOpen] = useState(false),
    [sort, setSort] = useState("Recommended");
  const [settings, setSettings] = useState(false),
    [selected, setSelected] = useState(null),
    [toast, setToast] = useState(""),
    [live, setLive] = useState(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const [enriched, setEnriched] = useState(() => read("contacts", {})),
    [page, setPage] = useState(1);
  const [queue, setQueue] = useState([]),
    [scope, setScope] = useState(""),
    [offline, setOffline] = useState(false),
    [pausing, setPausing] = useState(false);
  const [checking, setChecking] = useState("");
  const pause = useRef(false);
  const timer = useRef(),
    seq = useRef(0),
    results = useRef();
  const post = tab === "Requests",
    book = tab === "Saved";
  const notify = (msg) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3600);
  };
  function persist(k, v) {
    try {
      localStorage.setItem("scout." + k, JSON.stringify(v));
    } catch {
      notify("Browser storage unavailable. Changes last until reload.");
    }
  }
  function saveList(v) {
    setSaved(v);
    persist("saved", v);
  }
  const has = (b) => saved.some((x) => x.id === b.id);
  function toggle(b) {
    saveList(has(b) ? saved.filter((x) => x.id !== b.id) : [b, ...saved]);
    notify(has(b) ? "Removed from saved" : "Lead saved");
  }
  function update(b, v) {
    const next = { ...enriched, [b.id]: { ...enriched[b.id], ...v } };
    setEnriched(next);
    persist("contacts", next);
    if (has(b))
      saveList(saved.map((x) => (x.id === b.id ? { ...x, ...v } : x)));
  }
  function invalidate() {
    worker.current?.terminate();
    worker.current = null;
    setScan(null);
    seq.current++;
    setChecking("");
    setQueue([]);
    setOffline(false);
    setScope("");
    setPausing(false);
    setLoading(false);
    setLive(null);
    setError("");
    setPage(1);
  }
  function navigate(t) {
    invalidate();
    setTab(t);
    setCat(-1);
    setService(-1);
    setFilters(emptyFilters);
    setMode(
      t === "Saved"
        ? "Directory"
        : t === "Discover"
          ? "Local AI"
          : local
            ? "Google"
            : t === "Requests"
              ? "Directory"
              : "OpenStreetMap",
    );
    setFilterOpen(false);
    setSort("Recommended");
    setKeywords("");
    setApplied(t === "Saved" ? "" : "Chennai, India");
    setLoc(t === "Saved" ? "" : "Chennai, India");
    window.scrollTo(0, 0);
  }
  const location = loc.trim();
  const manual = post
    ? google(requestQuery(location, service, keywords))
    : "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent((categories[cat] || "businesses") + " in " + location);
  function stopScan() {
    seq.current++;
    worker.current?.terminate();
    worker.current = null;
    setLoading(false);
    setScan((previous) => ({
      ...previous,
      step: "Stopped · Partial results",
      stopped: true,
    }));
  }
  function startScan(id, refresh) {
    worker.current?.terminate();
    setScan({ step: "Finding " + location });
    setLoading(true);
    let preview = [];
    if (!refresh) setLive(null);
    results.current?.scrollIntoView({ block: "start" });
    const url = URL.createObjectURL(
      new Blob([window.scoutWorker], { type: "text/javascript" }),
    );
    function finish(message) {
      if (id !== seq.current) return;
      worker.current?.terminate();
      worker.current = null;
      setLoading(false);
      if (message) {
        setError(message);
        setScan(null);
        if (!refresh && isChennai(location)) setOffline(true);
      }
    }
    try {
      const task = new Worker(url);
      worker.current = task;
      task.onmessage = ({ data: { rows, append, error, done, ...status } }) => {
        if (id !== seq.current || task !== worker.current) return;
        if (error) return finish(error);
        if (append) {
          preview = preview.concat(append);
          if (!refresh || !live?.length || scan?.stopped) setLive(preview);
        }
        if (rows) setLive(rows);
        if (status.scope) setScope(status.scope);
        setScan((previous) => (done ? status : { ...previous, ...status }));
        if (done) finish();
      };
      task.onerror = () =>
        finish("The local search worker failed. Try OpenStreetMap.");
      task.postMessage({
        location,
        proxy: local ? window.location.origin : null,
        refresh,
      });
    } catch {
      finish("Local search could not start. Try a current browser.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function search(e, next = 1, override, refresh = false) {
    e?.preventDefault();
    if (checking || loading) return;
    const target = override || (mode === "Imported" ? "Local AI" : mode);
    if (!book && !location) {
      setError("Enter a city or neighbourhood.");
      return;
    }
    if (!local && post && target === "Directory") {
      window.open(manual, "_blank", "noopener,noreferrer");
      return;
    }
    const id = ++seq.current;
    setError("");
    setApplied(location);
    setMode(target);
    setOffline(false);
    setScope("");
    setQueue([]);
    if (!book && !post && target === "Local AI") return startScan(id, refresh);
    setScan(null);
    if (book || target === "Directory") {
      setLive(null);
      setLoading(false);
      if (
        !book &&
        !(post ? data.posts : directory).some((x) =>
          matches(x, { loc: location }),
        )
      ) {
        if (!post) return search(null, 1, "Local AI");
        if (local) return search(null, 1, "Google");
      }
    } else {
      setLoading(true);
      if (next === 1) setLive(null);
      const mapsSearch = target === "Google" && !post;
      try {
        if (mapsSearch) {
          let plan = next === 1 ? mapPlan(cat) : queue;
          let found = next === 1 ? [] : live || [];
          pause.current = false;
          setPausing(false);
          setLive(found);
          setQueue(plan);
          if (next === 1) results.current?.scrollIntoView({ block: "start" });
          while (plan.length && !pause.current) {
            const { rows, remaining } = await mapBatch(plan, location);
            if (id !== seq.current) return;
            found = mergeListings(found, rows);
            setLive(found);
            plan = remaining;
            setQueue(plan);
          }
        } else {
          const batch = await liveSearch({
            mode: target,
            loc: location,
            cat,
            service,
            post,
            keywords,
            page: next,
            onScope: (scope, partial) => {
              if (id === seq.current)
                setScope(scope + (partial ? " · Partial results" : ""));
            },
          });
          if (id !== seq.current) return;
          const merged = next === 1 ? batch : [...live, ...batch];
          const unique = [...new Map(merged.map((b) => [b.id, b])).values()];
          setLive(unique);
          setPage(next);
          if (next > 1 && unique.length === live.length)
            notify("No more unique results found.");
        }
      } catch (err) {
        if (seq.current === id) {
          setError(err.message);
          if (!mapsSearch && next === 1) setLive([]);
        }
      } finally {
        if (seq.current === id) {
          setLoading(false);
          setPausing(false);
        }
      }
      if (mapsSearch) return;
    }
    if (next === 1 && seq.current === id)
      requestAnimationFrame(() =>
        results.current?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "instant"
            : "smooth",
        }),
      );
  }
  const starter =
    !book &&
    live === null &&
    !loading &&
    !scan &&
    !error &&
    mode !== "Directory" &&
    isChennai(location);
  const showingDirectory =
    !book && !post && (starter || mode === "Directory" || offline);
  const googleResults = !book && !post && mode === "Google" && live !== null;
  const source = book
    ? saved
    : showingDirectory
      ? directory
      : post && (starter || mode === "Directory")
        ? data.posts
        : live;
  const filterLoc = book || mode === "Directory" ? applied : "";
  const rows = useMemo(() => {
    const rows = (source || [])
      .map((b) => (enriched[b.id] ? { ...b, ...enriched[b.id] } : b))
      .filter(
        (b) =>
          matches(b, { ...filters, cat, service, loc: filterLoc }) &&
          (source !== data.posts || matches(b, { query: keywords })),
      );
    if (sort === "Top rated")
      rows.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    if (sort === "Name A–Z") rows.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "Most reviewed")
      rows.sort((a, b) => (b.reviews || 0) - (a.reviews || 0));
    return rows;
  }, [source, enriched, filters, cat, service, filterLoc, keywords, sort]);
  const gaps =
    googleResults && !offline
      ? rows.filter((b) => !b.phone && !b.checked).slice(0, 10)
      : [];
  async function fillPhones() {
    const id = ++seq.current;
    pause.current = false;
    setError("");
    let found = 0,
      done = 0;
    try {
      for (const b of gaps) {
        if (pause.current) break;
        setChecking("Checking phone " + (done + 1) + " of " + gaps.length);
        const detail = await checkMapContact(b);
        if (seq.current !== id) return;
        if (detail.phone) found++;
        done++;
        setLive((old) =>
          old.map((x) => (x.id === b.id ? { ...x, ...detail } : x)),
        );
      }
      notify(found + " numbers found in " + done + " listings");
    } catch (err) {
      if (seq.current === id) setError(err.message);
    } finally {
      if (seq.current === id) setChecking("");
    }
  }
  const counts = useMemo(() => {
    let phone = 0,
      email = 0;
    for (const row of rows) {
      if (row.phone) phone++;
      if (row.email) email++;
    }
    return {
      phone: phone.toLocaleString("en-US"),
      email: email.toLocaleString("en-US"),
    };
  }, [rows]);
  const nFilters = Object.values(filters).filter(Boolean).length;
  const current = selected && { ...selected, ...enriched[selected.id] };
  const changeMode = (m) => {
    invalidate();
    setMode(m);
    if (m === "Directory") {
      setApplied("Chennai, India");
      setLoc("Chennai, India");
    }
  };
  const initials =
    profile.name
      .trim()
      .split(/\s+/)
      .map((s) => s[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "AV";
  const alerts =
    toast &&
    createPortal(
      <div className="toast" role="status">
        {toast}
      </div>,
      document.querySelector("dialog[open]") || document.body,
    );
  return (
    <>
      <header className="top">
        <div className="wrap bar">
          <button className="brand" onClick={() => navigate("Discover")}>
            <svg viewBox="0 0 36 36" fill="none">
              <circle
                cx="18"
                cy="18"
                r="15"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeDasharray="28 8 30 8 18"
                transform="rotate(-32 18 18)"
              />
              <path fill="currentColor" d="M31 5 21 21 5 31 15 15Z" />
              <circle cx="18" cy="18" r="2.2" fill="#0b100f" />
            </svg>
            Scout
          </button>
          <nav>
            {[
              ["Discover", Compass],
              ["Requests", Radio],
              ["Saved", Bookmark],
            ].map(([t, Icon]) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                onClick={() => navigate(t)}
              >
                <Icon />
                {t}
                {t === "Saved" && !!saved.length && (
                  <small>{saved.length}</small>
                )}
              </button>
            ))}
          </nav>
          <div className="account">
            <button
              className="icon"
              aria-label="Settings"
              onClick={() => setSettings(true)}
            >
              <Gear />
            </button>
            <button
              className="avatar"
              aria-label="Edit profile"
              onClick={() => setSettings(true)}
            >
              {initials}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap">
            <GlobeArt />
            <div className="intro">
              <h1>
                {book
                  ? "Your saved "
                  : post
                    ? "Find public "
                    : "Find your next "}
                <em>{book ? "leads." : post ? "requests." : "client."}</em>
              </h1>
              <p>
                {book
                  ? "Revisit your shortlist and pick up where you left off."
                  : post
                    ? "Explore public posts from people looking for your services."
                    : "Discover local businesses that could use your services."}
              </p>
            </div>
            <form className="search" onSubmit={search}>
              <label className="place">
                <MapPin />
                <input
                  aria-label="Location"
                  value={loc}
                  placeholder={book ? "All locations" : "City or neighbourhood"}
                  onChange={(e) => {
                    setLoc(e.target.value);
                    if (mode !== "Directory" && mode !== "Imported")
                      invalidate();
                  }}
                  onFocus={(e) => e.target.select()}
                  maxLength={120}
                />
              </label>
              {post ? (
                <label className="place">
                  <Search />
                  <input
                    value={keywords}
                    onChange={(e) => {
                      setKeywords(e.target.value);
                      invalidate();
                    }}
                    placeholder="Project keywords"
                    aria-label="Project keywords"
                  />
                </label>
              ) : (
                <Choice
                  icon={Store}
                  label="Category"
                  value={cat}
                  options={[
                    [-1, "All categories"],
                    ...categories.map((x, i) => [i, x]),
                  ]}
                  onChange={(i) => {
                    setCat(i);
                    if (
                      mode !== "Local AI" &&
                      mode !== "Directory" &&
                      mode !== "Imported"
                    )
                      invalidate();
                  }}
                />
              )}
              <Choice
                icon={Layers}
                label="Service"
                value={service}
                options={[
                  [-1, "All services"],
                  ...services
                    .slice(0, post || book ? 9 : 8)
                    .map((x, i) => [i, x]),
                ]}
                onChange={(i) => {
                  setService(i);
                  if (post && mode !== "Directory") invalidate();
                }}
              />
              <button
                disabled={loading || !!checking}
                className="primary searchbtn"
              >
                {loading ? <LoaderCircle className="spin" /> : <Search />}
                {loading
                  ? "Searching…"
                  : post
                    ? "Find requests"
                    : book
                      ? "Search saved"
                      : mode === "Local AI"
                        ? "Search businesses"
                        : mode === "Google"
                          ? "Search Google Maps"
                          : "Search leads"}
              </button>
            </form>
          </div>
        </section>
        <section className="wrap results" ref={results}>
          <div className="toolbar">
            <div className="heading">
              <h2>
                {book
                  ? "Saved leads"
                  : post
                    ? "Public requests"
                    : showingDirectory
                      ? "Chennai directory"
                      : mode === "Local AI" && scan
                        ? "Business listings"
                        : googleResults
                          ? "Google Maps results"
                          : "Business leads"}
              </h2>
              <span>{rows.length.toLocaleString("en-US")}</span>
            </div>
            <div className="tools">
              {!book && (
                <Choice
                  label="Search source"
                  classes="tool source"
                  value={mode}
                  options={[
                    [
                      "Directory",
                      post ? "Archived requests" : "Chennai offline",
                    ],
                    ...(!post ? [["Local AI", "Local AI"]] : []),
                    ...(local
                      ? [["Google", "Google" + (post ? " Search" : " Maps")]]
                      : []),
                    ...(mode === "Imported" ? [["Imported", "Imported"]] : []),
                    ...(!post ? [["OpenStreetMap", "OpenStreetMap"]] : []),
                  ]}
                  onChange={changeMode}
                />
              )}
              <button
                className={
                  "tool " + (filterOpen || nFilters ? "highlight" : "")
                }
                onClick={() => setFilterOpen(!filterOpen)}
                aria-expanded={filterOpen}
              >
                <SlidersHorizontal /> Filters{nFilters ? " · " + nFilters : ""}
              </button>
              {!post && (
                <Choice
                  label="Sort by"
                  icon={ArrowDownWideNarrow}
                  classes="tool sort"
                  value={sort}
                  options={[
                    "Recommended",
                    "Top rated",
                    "Most reviewed",
                    "Name A–Z",
                  ].map((x) => [x, x])}
                  onChange={setSort}
                />
              )}
              {!post && (
                <div className="switch">
                  {[
                    ["grid", LayoutGrid],
                    ["list", List],
                  ].map(([v, Icon]) => (
                    <button
                      key={v}
                      className={layout === v ? "on" : ""}
                      onClick={() => setLayout(v)}
                      aria-label={v + " view"}
                    >
                      <Icon />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          {filterOpen && (
            <div className="filters">
              <input
                aria-label="Filter by name"
                placeholder="Name, area or type"
                value={filters.query}
                onChange={(e) =>
                  setFilters({ ...filters, query: e.target.value })
                }
              />
              {!post && (
                <>
                  {[
                    ["missing", "No website listed"],
                    ["phone", "Has phone"],
                    ["email", "Has email"],
                  ].map(([k, l]) => (
                    <label key={k}>
                      <input
                        type="checkbox"
                        checked={filters[k]}
                        onChange={(e) =>
                          setFilters({ ...filters, [k]: e.target.checked })
                        }
                      />
                      {l}
                    </label>
                  ))}
                  <Choice
                    classes="tool"
                    label="Minimum rating"
                    value={filters.stars}
                    options={[
                      [0, "Any rating"],
                      [4, "4+ stars"],
                      [4.5, "4.5+ stars"],
                    ]}
                    onChange={(v) => setFilters({ ...filters, stars: v })}
                  />
                </>
              )}
              <button className="text" onClick={() => setFilters(emptyFilters)}>
                Reset
              </button>
              <button
                className="secondary"
                disabled={!rows.length}
                onClick={() => exportRows(rows)}
              >
                <Download />
                CSV
              </button>
            </div>
          )}
          {scan && (
            <div className="worldStatus">
              <div className="contactBar progress" role="status">
                <div>
                  {loading && <LoaderCircle className="spin" />}
                  <span>
                    {scan.step ||
                      (scan.cached
                        ? "Saved locally"
                        : scan.warning
                          ? "Partial results"
                          : "Search complete") +
                        " · " +
                        new Date(scan.time).toLocaleDateString() +
                        " · " +
                        scan.merged.toLocaleString() +
                        " duplicates merged"}
                  </span>
                  {loading ? (
                    <button className="text" onClick={stopScan}>
                      Stop
                    </button>
                  ) : (
                    <button
                      className="text"
                      onClick={() => search(null, 1, "Local AI", true)}
                    >
                      {scan.stopped ? "Continue search" : "Refresh"}
                    </button>
                  )}
                </div>
                {scope && <span>{scope}</span>}
              </div>
              {scan.warning && (
                <p className="error" role="alert">
                  {scan.warning}
                </p>
              )}
            </div>
          )}
          {googleResults && (
            <div className="contactBar progress" role="status">
              <div>
                {loading && <LoaderCircle className="spin" />}
                {checking ? (
                  <>
                    <span>{checking}</span>
                    <button
                      className="text"
                      onClick={() => {
                        pause.current = true;
                      }}
                    >
                      Stop
                    </button>
                  </>
                ) : (
                  <>
                    <span>
                      {loading
                        ? pausing
                          ? "Finishing this batch…"
                          : "Searching " +
                            (categories[queue[0]?.cat] || "Google Maps") +
                            " · " +
                            location
                        : queue.length
                          ? "Search paused"
                          : "Google Maps search finished"}{" "}
                      · {live.length} found
                    </span>
                    {!!queue.length &&
                      (loading ? (
                        <button
                          className="text"
                          disabled={pausing}
                          onClick={() => {
                            pause.current = true;
                            setPausing(true);
                          }}
                        >
                          Pause
                        </button>
                      ) : (
                        <button
                          className="text"
                          onClick={() => search(null, 2)}
                        >
                          Resume
                        </button>
                      ))}
                    {!loading && gaps.length > 0 && (
                      <button className="text" onClick={fillPhones}>
                        Find missing phones ({gaps.length})
                      </button>
                    )}
                  </>
                )}
              </div>
              {isChennai(location) && (
                <button className="text" onClick={() => setOffline(!offline)}>
                  {offline ? "Back to Google Maps" : "Browse Chennai directory"}
                </button>
              )}
            </div>
          )}
          {!book && !post && (
            <div className="contactBar">
              <div>
                <span>
                  {counts.phone} with phone · {counts.email} with email
                </span>
                {(rows.length > 0 || filters.phone) && (
                  <button
                    className={"text " + (filters.phone ? "chosen" : "")}
                    onClick={() =>
                      setFilters({ ...filters, phone: !filters.phone })
                    }
                  >
                    {filters.phone ? "Show all" : "With phone only"}
                  </button>
                )}
              </div>
              <div>
                <Link className="text" url={manual}>
                  Google Maps <ExternalLink />
                </Link>
                <button className="text" onClick={() => setPaste(true)}>
                  Paste listings
                </button>
              </div>
            </div>
          )}
          {scan && (
            <div className="contactBar credit">
              <span>
                <Link
                  className="text"
                  url="https://www.openstreetmap.org/copyright"
                >
                  © OpenStreetMap contributors
                </Link>
                {" · "}
                <Link
                  className="text"
                  url="https://docs.overturemaps.org/attribution/#places"
                >
                  Overture Maps {scan.release?.slice(0, 10)}
                </Link>
                {scan.inferred > 0 &&
                  " · " +
                    scan.inferred.toLocaleString() +
                    " categories inferred locally"}
              </span>
            </div>
          )}
          {showingDirectory && (
            <div className="contactBar credit">
              <span>
                Offline listings · {directoryDate} · Includes{" "}
                <Link
                  className="text"
                  url="https://www.openstreetmap.org/copyright"
                >
                  © OpenStreetMap contributors
                </Link>{" "}
                (
                <Link
                  className="text"
                  url="https://opendatacommons.org/licenses/odbl/1-0/"
                >
                  ODbL
                </Link>
                )
              </span>
            </div>
          )}
          {post && (
            <p className="note">
              {mode === "Google" && !starter
                ? "Check each source to confirm the work is still available."
                : "Archived examples. Search Google for current requests."}{" "}
              <Link url={manual}>
                Search Google <ExternalLink />
              </Link>
            </p>
          )}
          {!starter && mode === "OpenStreetMap" && (
            <p className="note">
              {scope || "OpenStreetMap"} ·{" "}
              <Link url="https://www.openstreetmap.org/copyright">
                © OpenStreetMap contributors
              </Link>
            </p>
          )}
          {error && (
            <div role="alert" className="error">
              {error}{" "}
              {(mode === "Google" || mode === "Local AI") &&
                !post &&
                !live?.length && (
                  <button
                    className="text"
                    onClick={() => search(null, 1, "OpenStreetMap")}
                  >
                    Try OpenStreetMap
                  </button>
                )}
              <Link url={manual}>
                Search Google directly <ArrowUpRight />
              </Link>
            </div>
          )}
          {loading && !rows.length && !showingDirectory ? (
            <div className="grid">
              {[1, 2, 3].map((x) => (
                <div className="skeleton" key={x} />
              ))}
            </div>
          ) : rows.length ? (
            <ResultsPage
              rows={rows}
              top={results}
              key={JSON.stringify([
                tab,
                showingDirectory,
                mode,
                filters,
                sort,
                cat,
                service,
                applied,
              ])}
            >
              {(visible) => (
                <div className={"grid " + (post ? "requests" : layout)}>
                  {visible.map((b, i) => (
                    <Lead
                      b={b}
                      notify={notify}
                      index={i}
                      service={service}
                      key={b.id}
                      active={has(b)}
                      toggle={() => toggle(b)}
                      open={() => setSelected(b)}
                    />
                  ))}
                </div>
              )}
            </ResultsPage>
          ) : (
            <div className="empty">
              <Compass />
              <h2>
                {!scan?.stopped &&
                !starter &&
                !showingDirectory &&
                mode !== "Directory" &&
                !live
                  ? "Search " + mode
                  : scan?.stopped
                    ? "Search stopped"
                    : book && !saved.length
                      ? "No saved leads yet"
                      : "No matches found"}
              </h2>
              <p>
                {book && !saved.length
                  ? "Use the bookmark on a business or request to keep it here."
                  : scan?.stopped
                    ? "Continue the search to load more listings."
                    : !starter &&
                        !showingDirectory &&
                        mode !== "Directory" &&
                        !live
                      ? "Choose a location and run your search."
                      : "Try another area, category or service."}
              </p>
              <div>
                {!book &&
                  !scan?.stopped &&
                  !starter &&
                  !showingDirectory &&
                  mode !== "Directory" &&
                  !live && (
                    <button className="primary" onClick={search}>
                      Search now
                    </button>
                  )}
                <button
                  className="secondary"
                  onClick={() =>
                    navigate(book && !saved.length ? "Discover" : tab)
                  }
                >
                  {book && !saved.length ? "Discover leads" : "Reset search"}
                </button>
                {!book && (
                  <Link className="secondary" url={manual}>
                    Open Google <ExternalLink />
                  </Link>
                )}
              </div>
            </div>
          )}
          {post && mode === "Google" && page < 10 && !!live?.length && (
            <button
              className="secondary load"
              disabled={loading}
              onClick={() => search(null, page + 1)}
            >
              Load more
            </button>
          )}
          <footer>
            {book
              ? "Saved on this device."
              : showingDirectory
                ? "Chennai directory."
                : mode === "Directory" || starter
                  ? "Archived requests."
                  : "Source · " + mode}{" "}
            {!post &&
              "Category images are illustrative. Verify contact details and service needs before outreach."}
            {!book && (
              <Link url={manual}>
                Search on Google <ArrowUpRight />
              </Link>
            )}
          </footer>
        </section>
      </main>
      {paste && (
        <PasteListings
          loc={location}
          cat={cat}
          manual={manual}
          close={() => setPaste(false)}
          accept={(items) => {
            invalidate();
            setMode("Imported");
            setApplied(location);
            setLive(items);
            setCat(-1);
            setService(-1);
            setFilters(emptyFilters);
            setPaste(false);
            notify("Imported " + items.length + " listings");
          }}
        />
      )}
      {current && !settings && (
        <Details
          b={current}
          key={current.id}
          close={() => setSelected(null)}
          profile={profile}
          saved={has(current)}
          toggle={() => toggle(current)}
          update={(v) => update(current, v)}
          onSettings={() => setSettings(true)}
          service={service}
          notify={notify}
        />
      )}
      {settings && (
        <Settings
          profile={profile}
          close={() => setSettings(false)}
          save={(p) => {
            setProfile(p);
            persist("profile", p);
            setSettings(false);
            notify("Settings saved");
          }}
        />
      )}
      {alerts}
    </>
  );
}
