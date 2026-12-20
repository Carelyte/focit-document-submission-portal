export function PortalIcon({ name }) {
  let shape;
  switch (name) {
    case "overview":
      shape = <><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="5" rx="1.5" /><rect x="13" y="10" width="8" height="11" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /></>;
      break;
    case "documents":
      shape = <><path d="M6 3.5h8l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" /><path d="M14 3.5v4h4M8 12h8M8 16h8" /></>;
      break;
    case "activity":
      shape = <><path d="M3 12h4l3-7 4 14 3-7h4" /><path d="M3 21h18" /></>;
      break;
    case "calendar":
      shape = <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>;
      break;
    case "approved":
      shape = <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16.5 9" /></>;
      break;
    case "pending":
      shape = <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>;
      break;
    case "attention":
      shape = <><path d="M10.3 4.4 2.8 17.5A1.7 1.7 0 0 0 4.3 20h15.4a1.7 1.7 0 0 0 1.5-2.5L13.7 4.4a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 3h.01" /></>;
      break;
    case "search":
      shape = <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></>;
      break;
    case "view":
      shape = <><path d="M2.5 12s3.3-7 9.5-7 9.5 7 9.5 7-3.3 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="2.5" /></>;
      break;
    case "reject":
      shape = <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6m0-6-6 6" /></>;
      break;
    case "logout":
      shape = <><path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>;
      break;
    case "student":
      shape = <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2Z" /></>;
      break;
    case "department":
      shape = <><path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-3h4v3" /></>;
      break;
    case "faculty":
      shape = <><path d="m3 9 9-6 9 6-9 6-9-6Z" /><path d="M7 12v5c3 2.5 7 2.5 10 0v-5M21 9v7" /></>;
      break;
    case "shield":
      shape = <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>;
      break;
    case "arrow":
      shape = <><path d="M5 12h14m-6-6 6 6-6 6" /></>;
      break;
    case "arrow-left":
      shape = <><path d="M19 12H5m6 6-6-6 6-6" /></>;
      break;
    case "school":
      shape = <><path d="m2 10 10-7 10 7-10 7L2 10Z" /><path d="M6 13v5c4 3 8 3 12 0v-5M22 10v7" /></>;
      break;
    default:
      shape = <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16.5 9" /></>;
  }
  return <svg className="portal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shape}</svg>;
}
