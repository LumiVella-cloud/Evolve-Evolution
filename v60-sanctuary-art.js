const contours={
  drop:"M24 5C19 13 12 22 12 29a12 12 0 0 0 24 0C36 22 29 13 24 5Z M18 30q0 5 5 7",
  leaf:"M9 34Q7 13 39 8q0 31-22 30 M8 42 32 16 M20 30l-1-9m1 9 10-2",
  moth:"M24 26C13 4 4 8 6 24q3 9 14 6C7 39 20 45 24 31c4 14 17 8 4-1q11 3 14-6C44 8 35 4 24 26Z M24 16v21",
  gem:"m6 18 8-9h20l8 9-18 23Z M6 18h36M14 9l10 32L34 9",
  shell:"M20 39C-2 28 6 11 24 8c18 3 26 20 4 31Z M24 36V10M21 36 12 17m15 19 9-19",
  bird:"M8 33l10-7c3-11 9-16 16-12l8 4-8 3c-1 13-13 18-26 12Z M22 31q10 2 9-8m-8 12-3 6m8-7 1 6",
  moon:"M35 35A17 17 0 1 1 24 7a15 15 0 0 0 11 28Z M36 9v10m-5-5h10",
  fox:"M7 8l12 9h10l12-9-5 22-12 11-12-11Z M12 27l12 8 12-8 M20 26h-2m12 0h-2",
  flower:"M24 21C8 14 21 4 24 15c3-11 16-1 0 6 15-5 17 9 5 7 10 9-5 14-5 2-1 12-15 7-5-2-12 2-10-12 5-7Z M24 33v10",
  star:"m24 5 4 13 13 6-13 5-4 13-5-13-12-5 12-6Z",
  stag:"M17 18q7-5 14 0l-3 17-4 6-4-6Z M17 20 10 9m7 7-1-11m15 15 7-11m-7 7 1-11",
  lantern:"M17 12h14l5 7-4 20H16l-4-20Zm-5 7h24M20 19l1 19m7-19-1 19M20 12V6h8v6",
  tree:"M24 7C36 3 46 23 36 29c-3 9-24 8-28-1C0 18 11 5 24 7ZM24 18v24m0-12-8-7m8 12 9-11",
  mushroom:"M5 26C6 7 29 3 35 26Z M17 26l-2 14h10l-2-14m10 9c1-11 12-11 13 0Zm6 1v6M13 21h2m8-6h2m2 7h2",
  stone:"M4 36l4-11 12-4 7 8-2 10H7Zm25-2 4-15 9-3 4 12-5 9Z M10 29l9-3",
  bee:"M14 21C0 20 5 9 15 15l9 8 9-8c10-6 15 5 1 6 M34 30a10 8 0 1 1-20 0 10 8 0 1 1 20 0Zm-16-6v12m6-14v16m6-14v12",
  pool:"M5 29h38q-3 8-19 9Q8 37 5 29Zm19 9v6m-7 0h14M11 24q5-5 12 0t13 0",
  planter:"M10 28h28l-4 14H14Zm14 0V10m0 12Q8 23 10 10q12 0 14 12Zm0-3Q38 20 39 7q-13 0-15 12Z",
  swing:"M8 42 14 9h20l6 33M19 9v22m10-22v22M16 31h16v4H16Z",
  bridge:"M5 35q19-24 38 0M5 28q19-24 38 0M12 22v8m12-14v8m12-2v8M5 38h38",
  arch:"M9 42V24a15 15 0 0 1 30 0v18M16 42V24a8 8 0 1 1 16 0v18 M7 35h10m14 0h10",
  tower:"M12 42V25h24v17ZM10 25a14 14 0 0 1 28 0Zm14-15V5M20 42V31h8v11",
  palace:"M6 42V17l6-7 6 7v25m12 0V17l6-7 6 7v25M18 42V24l6-9 6 9M3 42h42m-23 0v-9h4v9",
  sun:"M24 15a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0-10v5m0 28v5M5 24h5m28 0h5M10 10l4 4m20 20 4 4m0-28-4 4M14 34l-4 4",
  flame:"M24 5c2 13 20 18 14 30-5 10-25 10-29-3-3-9 5-15 9-19 0 6 2 8 4 9Z M24 24q13 16 0 17-12-1 0-17Z",
  medal:"M10 6h8l6 12 6-12h8l-9 18H19Z M34 32a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z m-10-5 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z",
  crown:"m7 12 9 9 8-12 8 12 9-9-5 25H12Z M12 31h24",
  gift:"M7 21h34v7H7Zm3 7h28v14H10Zm14-7v21m0-21C6 20 12 5 20 13Zm0 0c18-1 12-16 4-8Z",
  ticket:"M5 13h38v8a3 3 0 0 0 0 6v8H5v-8a3 3 0 0 0 0-6Zm23 3v4m0 3v4m0 3v3",
  feather:"M7 41C18 25 32 17 41 7M12 35C8 17 24 6 41 7c-1 16-13 30-29 28Zm12-10 1-10m5 5 8-2",
  chime:"M8 14h32L24 6Zm7 0v17m9-17v22m9-22v17m-18 2v6m9-1v6m9-11v6"
};
const svgNamespace="http://www.w3.org/2000/svg";

export function sanctuaryArt(kind){
  const icon=document.createElementNS(svgNamespace,"svg");
  icon.setAttribute("viewBox","0 0 48 48");
  icon.setAttribute("aria-hidden","true");
  icon.setAttribute("focusable","false");
  icon.classList.add("sanctuary-illustration");
  const path=document.createElementNS(svgNamespace,"path");
  path.setAttribute("d",contours[kind] || contours.star);
  icon.append(path);
  return icon;
}
