import { numberFrom } from "./contacts.mjs";
import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Mail,
  Phone,
  ExternalLink,
  MapPin,
  Copy,
  Globe2,
  Sparkles,
  ArrowUpRight,
  Bookmark,
  Monitor,
  Smartphone,
  Download,
  ArrowLeft,
  Search,
  Check,
  ChevronDown,
} from "lucide-react";
import {
  categories,
  opportunities,
  idea,
  services,
  maps,
  safeURL,
  phoneURL,
  pitches,
  google,
  findEmail,
  lookupPhone,
} from "./leads.mjs";
import { generate, themes } from "./generator.mjs";
export function download(text, type, file) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: file,
  });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function Modal({ children, close, kind = "", label = "Details" }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={kind}
      aria-label={label}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <button className="icon close" aria-label="Close" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  );
}
export const Link = ({ url, children, ...props }) => (
  <a href={safeURL(url)} target="_blank" rel="noopener noreferrer" {...props}>
    {children}
  </a>
);
export function BookmarkButton({ active, toggle }) {
  return (
    <button
      title={active ? "Remove from saved" : "Save lead"}
      aria-label={active ? "Remove from saved" : "Save lead"}
      aria-pressed={active}
      className={"icon mark " + (active ? "saved" : "")}
      onClick={(e) => {
        e.stopPropagation();
        toggle();
      }}
    >
      <Bookmark fill={active ? "currentColor" : "none"} />
    </button>
  );
}
function Preview({ b, back, close }) {
  const [mobile, setMobile] = useState(false),
    [title, setTitle] = useState(""),
    [style, setStyle] = useState("Signature");
  const html = generate(b, window.images[b.cat], title, style);
  return (
    <Modal kind="preview" close={close} label="Website preview">
      <div className="previewbar">
        <button className="secondary" onClick={back}>
          <ArrowLeft /> Back
        </button>
        <strong>{b.name}</strong>
        <div className="switch">
          <button
            title="Desktop"
            className={!mobile ? "on" : ""}
            onClick={() => setMobile(false)}
          >
            <Monitor />
          </button>
          <button
            title="Mobile"
            className={mobile ? "on" : ""}
            onClick={() => setMobile(true)}
          >
            <Smartphone />
          </button>
        </div>
        <button
          className="primary"
          onClick={() =>
            download(
              html,
              "text/html",
              b.name.replace(/[^a-z0-9]+/gi, "-") + "-concept.html",
            )
          }
        >
          <Download /> Download HTML
        </button>
      </div>
      <div className="editbar">
        <label>
          Headline
          <input
            aria-label="Headline"
            maxLength={90}
            value={title}
            placeholder={themes[b.cat][0]}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <select
          aria-label="Theme"
          value={style}
          onChange={(e) => setStyle(e.target.value)}
        >
          {["Signature", "Modern", "Night"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <iframe
        title="Generated website"
        style={{ width: mobile ? "390px" : "100%" }}
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        srcDoc={html}
      />
    </Modal>
  );
}
export function Details({
  b,
  saved,
  toggle,
  close,
  profile,

  update,
  onSettings,
  service,
  notify,
}) {
  const [preview, setPreview] = useState(false),
    [s, setService] = useState(
      opportunities(b).includes(service) ? service : opportunities(b)[0],
    );
  const [method, setMethod] = useState(b.post ? "email" : "call"),
    [loading, setLoading] = useState(false),
    [draft, setDraft] = useState(null);
  const script = pitches(b, s, profile),
    content = draft ?? script[method];
  const source = b.source || maps(b);
  const [pending, setPending] = useState(null),
    [edit, setEdit] = useState(false),
    [value, setValue] = useState(b.phone || "");
  async function lookup(kind) {
    setLoading(true);
    try {
      const data = kind === "phone" ? await lookupPhone(b) : await findEmail(b);
      if (data) {
        if (kind === "phone") setPending(data);
        else update(data);
      } else notify("No matching " + kind + " found. Try the source link.");
    } catch (e) {
      notify(e.message);
    } finally {
      setLoading(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        (method === "email" ? "Subject: " + script.subject + "\n\n" : "") +
          content,
      );
      notify("Copied to clipboard");
    } catch {
      document.querySelector("dialog textarea")?.select();
      notify("Text selected. Use Copy on your device.");
    }
  }
  if (preview)
    return <Preview b={b} back={() => setPreview(false)} close={close} />;
  return (
    <Modal close={close} kind="drawer" label={b.name}>
      {!b.post && (
        <div className="cover">
          <img alt="" src={window.images[b.cat]} />
          <span>Illustrative image</span>
        </div>
      )}
      <div className="details">
        <div className="row">
          <span className="eyebrow">
            {b.post ? "Public request" : b.kind || categories[b.cat]}
          </span>
          <BookmarkButton active={saved} toggle={toggle} />
        </div>
        <h2>{b.name}</h2>
        {b.post ? (
          <>
            <p>
              {b.author} · {b.date || "Date unavailable"}
            </p>
            <p>{b.summary}</p>
            <Link className="primary" url={source}>
              Read original post <ArrowUpRight />
            </Link>
            <p className="sub">
              Check the date, location and availability before responding.
            </p>
          </>
        ) : (
          <>
            <p className="line">
              <MapPin />
              {b.address || b.area}
            </p>
            <div className="sources">
              <Link url={source}>
                {b.provider === "OpenStreetMap"
                  ? "View map pin"
                  : "View source"}{" "}
                <ExternalLink />
              </Link>
              {b.otherSource && (
                <Link url={b.otherSource}>
                  Additional source <ExternalLink />
                </Link>
              )}
              <Link url={maps(b)}>
                Google Maps <ExternalLink />
              </Link>
            </div>
            {b.social && (
              <Link url={b.social} className="text">
                Listed social profile <ExternalLink />
              </Link>
            )}
            <div className="contacts">
              <div>
                <Phone />
                {b.phone ? (
                  <a href={phoneURL(b)}>{b.phone}</a>
                ) : (
                  <span>No number in this listing</span>
                )}
                {globalThis.scoutProxy && !b.phone && (
                  <button
                    disabled={loading}
                    className="text"
                    onClick={() => lookup("phone")}
                  >
                    {loading ? "Checking…" : "Find phone"}
                  </button>
                )}
                <button
                  className="text"
                  onClick={() => {
                    setValue(b.phone || "");
                    setEdit(!edit);
                  }}
                >
                  {edit ? "Cancel" : b.phone ? "Edit" : "Add"}
                </button>
              </div>
              {pending && (
                <div className="verify">
                  <Link className="text" url={pending.phoneSource}>
                    Check this Maps listing <ExternalLink />
                  </Link>
                  <span>
                    {pending.phone} · {pending.phoneAddress || b.area}
                  </span>
                  <button
                    className="secondary"
                    onClick={() => {
                      update(pending);
                      setPending(null);
                      setEdit(false);
                    }}
                  >
                    Use this number
                  </button>
                  <button onClick={() => setPending(null)}>Dismiss</button>
                </div>
              )}
              {edit && (
                <form
                  className="numberForm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const phone = numberFrom(value, true);
                    if (!phone) {
                      notify("Enter a valid phone number.");
                      return;
                    }
                    update({ phone, phoneSource: "", manualPhone: true });
                    setEdit(false);
                    setPending(null);
                  }}
                >
                  <input
                    autoFocus
                    type="tel"
                    placeholder="Paste the number from Maps"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                  <button className="secondary">Save</button>
                </form>
              )}
              {b.phoneSource ? (
                <Link className="sub" url={b.phoneSource}>
                  Phone source <ExternalLink />
                </Link>
              ) : b.manualPhone ? (
                <p className="sub">Number added by you</p>
              ) : null}
              <div>
                <Mail />
                {b.email ? (
                  <a href={"mailto:" + b.email}>{b.email}</a>
                ) : (
                  <>
                    <span>Email not listed</span>
                    {globalThis.scoutProxy && (
                      <button
                        className="text"
                        disabled={loading}
                        onClick={() => lookup("email")}
                      >
                        {loading ? "Searching…" : "Find email"}
                      </button>
                    )}
                  </>
                )}
              </div>
              {b.emailSource && (
                <Link className="sub" url={b.emailSource}>
                  Potential match · verify email source <ExternalLink />
                </Link>
              )}
              <div>
                <Globe2 />
                {b.website ? (
                  <Link url={b.website}>
                    {new URL(b.website).hostname} <ExternalLink />
                  </Link>
                ) : (
                  <>
                    <span>No website listed</span>
                    <Link
                      className="text"
                      url={google(b.name + " " + b.area + " official website")}
                    >
                      Verify <ArrowUpRight />
                    </Link>
                  </>
                )}
              </div>
              {!b.email && (
                <Link
                  className="sub"
                  url={google(
                    b.name + " " + b.area + " business contact email",
                  )}
                >
                  Check public contact pages <ExternalLink />
                </Link>
              )}
              {b.hours && (
                <details>
                  <summary>Opening hours</summary>
                  <p className="sub">{b.hours}</p>
                </details>
              )}
            </div>
            <button className="primary full" onClick={() => setPreview(true)}>
              <Sparkles /> Generate website <ArrowUpRight />
            </button>
            <h3>Service opportunity</h3>
            <select
              aria-label="Pitch service"
              value={s}
              onChange={(e) => {
                setService(+e.target.value);
                setDraft(null);
              }}
            >
              {opportunities(b).map((v) => (
                <option key={v} value={v}>
                  {services[v]}
                </option>
              ))}
            </select>
            <p>
              {s === 0
                ? "There’s no website link in this listing. Check for an existing site first. "
                : ""}
              You could offer {idea(b, s)}.
            </p>
            <p className="sub">
              Suggested from the listing and category. Confirm the need with the
              business before pitching.
            </p>
          </>
        )}
        <div className="row">
          <h3>Outreach</h3>
          <button onClick={onSettings} className="text">
            Edit signature
          </button>
        </div>
        <div className="tabs">
          {["call", "email"].map((x) => (
            <button
              key={x}
              className={x === method ? "active" : ""}
              onClick={() => {
                setMethod(x);
                setDraft(null);
              }}
            >
              {x === "call" ? (
                <>
                  <Phone />
                  Call script
                </>
              ) : (
                <>
                  <Mail />
                  Email
                </>
              )}
            </button>
          ))}
        </div>
        {method === "email" && <p>Subject: {script.subject}</p>}
        <textarea
          rows={9}
          aria-label="Outreach draft"
          value={content}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="row">
          <button onClick={copy} className="secondary">
            <Copy />
            Copy draft
          </button>
          {method === "call" && b.phone && (
            <a className="primary" href={phoneURL(b)}>
              Call <Phone />
            </a>
          )}
          {method === "email" && (
            <a
              className="primary"
              href={
                "mailto:" +
                (b.email || "") +
                "?subject=" +
                encodeURIComponent(script.subject) +
                "&body=" +
                encodeURIComponent(content)
              }
            >
              Open email <Mail />
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
}
export function Settings({ profile, save, close }) {
  const [p, setP] = useState(profile);
  return (
    <Modal close={close} label="Settings">
      <form
        className="settings"
        onSubmit={(e) => {
          e.preventDefault();
          save(p);
        }}
      >
        <h2>Settings</h2>
        <p>Personalize your call and email drafts.</p>
        <label>
          Your name
          <input
            value={p.name}
            onChange={(e) => setP({ ...p, name: e.target.value })}
          />
        </label>
        <label>
          Business or studio
          <input
            value={p.agency}
            onChange={(e) => setP({ ...p, agency: e.target.value })}
          />
        </label>
        <p className="sub">
          Saved leads, contact edits and your signature stay in this browser.
        </p>
        <button className="primary full">
          <Check />
          Save settings
        </button>
      </form>
    </Modal>
  );
}
