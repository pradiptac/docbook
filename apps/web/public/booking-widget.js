/* Docbook booking widget loader: replaces #docbook-booking (or sits after this
 * script) with an iframe showing the next open times. Booking opens in a new tab. */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var origin = new URL(script.src).origin;
  var doctor = script.getAttribute("data-doctor");
  var clinic = script.getAttribute("data-clinic");
  var slug = doctor || clinic;
  if (!slug) return;
  var target = document.getElementById(script.getAttribute("data-target") || "docbook-booking");
  var frame = document.createElement("iframe");
  var q = "?ref=" + encodeURIComponent(location.hostname) + (clinic ? "&kind=clinic" : "");
  frame.src = origin + "/embed/book/" + encodeURIComponent(slug) + q;
  frame.title = script.getAttribute("data-title") || "Book an appointment";
  frame.loading = "lazy";
  frame.style.cssText = "width:100%;max-width:520px;border:0;min-height:320px;height:420px;color-scheme:normal;display:block";
  frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  window.addEventListener("message", function (e) {
    if (e.origin !== origin || e.source !== frame.contentWindow) return;
    var d = e.data;
    if (d && d.type === "docbook:height" && typeof d.height === "number") {
      frame.style.height = Math.min(Math.max(d.height, 200), 2000) + "px";
    }
  });
  if (target) target.appendChild(frame);
  else script.parentNode.insertBefore(frame, script.nextSibling);
})();
