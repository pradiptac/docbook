import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { API_BASE_URL } from "./config";
import { docbookPath, isAllowedPortalPath, webScreenHref } from "./web-session";

/** Web page → native screen, where the app has one. */
const NATIVE: Array<[RegExp, (m: RegExpExecArray) => string]> = [
  [/^\/patient\/consults\/([^/?#]+)/, (m) => `/consult/${m[1]}`],
  [/^\/patient\/consults/, () => "/consults"],
  [/^\/doctor\/instant\/([^/?#]+)/, (m) => `/consult/${m[1]}`],
  [/^\/doctor\/instant/, () => "/instant"],
  [/^\/consult\/?$/, () => "/consult"],
  [/^\/patient\/visit\/([^/?#]+)/, (m) => `/visit/${m[1]}`],
  [/^\/patient\/check-in\/([^/?#]+)/, (m) => `/check-in/${m[1]}`],
  [/^\/patient\/check-in\/?$/, () => "/daily-checkin"],
  [/^\/patient\/falls/, () => "/falls"],
  [/^\/patient\/quit\/?$/, () => "/quit"],
  [/^\/patient\/breathe\/?$/, () => "/breathe"],
  [/^\/patient\/mind\/?$/, () => "/mind"],
  [/^\/patient\/sugar\/?$/, () => "/sugar"],
  [/^\/patient\/joints\/?$/, () => "/joints"],
  [/^\/patient\/feedback\/([^/?#]+)/, (m) => `/feedback/${m[1]}`],
  [/^\/patient\/appointments/, () => "/(app)/appointments"],
  [/^\/patient\/prescriptions/, () => "/prescriptions"],
  [/^\/patient\/invoices/, () => "/invoices"],
  [/^\/patient\/reviews/, () => "/reviews"],
  [/^\/patient\/medicines#cabinet/, () => "/cabinet"],
  [/^\/patient\/medicines/, () => "/medicines"],
  [/^\/patient\/health#doctor-reviews/, () => "/report-reviews"],
  [/^\/patient\/health/, () => "/health"],
  [/^\/patient\/vaccines/, () => "/vaccines"],
  [/^\/patient\/children\?child=([^&#]+)/, (m) => `/child-health?id=${m[1]}`],
  [/^\/patient\/children/, () => "/child-health"],
  [/^\/patient\/pregnancy/, () => "/pregnancy"],
  [/^\/patient\/cycle/, () => "/periods"],
  [/^\/patient\/handouts\/([^/?#]+)\?lang=hi/, (m) => `/handout/${m[1]}?lang=hi`],
  [/^\/patient\/handouts\/([^/?#]+)/, (m) => `/handout/${m[1]}`],
  [/^\/patient\/handouts/, () => "/handouts"],
  [/^\/patient\/family/, () => "/family"],
  [/^\/patient\/care-plan/, () => "/care-plan"],
  [/^\/patient\/lab-tests\/([^/?#]+)/, (m) => `/lab-order/${m[1]}`],
  [/^\/patient\/lab-tests/, () => "/my-lab-tests"],
  [/^\/lab-tests\/cart\?suggestion=([^&#]+)/, (m) => `/lab-cart?suggestion=${m[1]}`],
  [/^\/lab-tests\/cart/, () => "/lab-cart"],
  [/^\/test-guide\/([^/?#]+)/, (m) => `/test-guide/${m[1]}`],
  [/^\/test-guide\/?(?:[?#]|$)/, () => "/test-guide"],
  [/^\/lab-tests\/?$/, () => "/lab-tests"],
  [/^\/patient\/reminders/, () => "/wellness"],
  [/^\/patient\/diary/, () => "/diary"],
  [/^\/patient\/challenges/, () => "/challenges"],
  [/^\/patient\/checkups/, () => "/checkups"],
  [/^\/patient\/checks/, () => "/checks"],
  [/^\/patient\/procedures/, () => "/procedures"],
  [/^\/patient\/exercises/, () => "/exercises"],
  [/^\/patient\/diet/, () => "/diet"],
  [/^\/patient\/plan-certificate\/([^/?#]+)/, (m) => `/plan-certificate?id=${m[1]}`],
  [/^\/patient\/events\/certificate\/([^/?#]+)/, (m) => `/event-certificate?id=${m[1]}`],
  [/^\/patient\/events/, () => "/my-events"],
  [/^\/events\/in\/([^/?#]+)/, () => "/events"],
  [/^\/events\/([^/?#]+)/, (m) => `/event?slug=${m[1]}`],
  [/^\/events\/?$/, () => "/events"],
  [/^\/patient\/week/, () => "/week"],
  [/^\/patient\/points/, () => "/year"],
  [/^\/patient\/activity/, () => "/activity"],
  [/^\/patient\/goals/, () => "/goals"],
  [/^\/patient\/emergency/, () => "/emergency-card"],
  [/^\/patient\/refer/, () => "/refer"],
  // Travel for care. A new request, edits and sharing stay web pages.
  [/^\/patient\/medical-tourism\/([^/?#]+)\/plan/, (m) => `/trip-plan?id=${m[1]}`],
  [/^\/patient\/medical-tourism\/(?!new\/?(?:[?#]|$))([^/?#]+)\/?(?:[?#]|$)/, (m) => `/trip/${m[1]}`],
  [/^\/patient\/medical-tourism\/?(?:[?#]|$)/, () => "/trips"],
  [/^\/patient\/waitlist/, () => "/waitlist"],
  [/^\/patient\/abha/, () => "/abha"],
  [/^\/patient\/privacy/, () => "/privacy"],
  [/^\/patient\/(settings|account)/, () => "/account"],
  [/^\/patient\/?$/, () => "/(app)"],
  [/^\/doctor\/messages\?visit=([^&#]+)/, (m) => `/messages/${m[1]}`],
  [/^\/doctor\/messages/, () => "/(app)/doctor-messages"],
  [/^\/doctor\/(appointments|queue)/, () => "/(app)/doctor-appointments"],
  [/^\/doctor\/schedule-exceptions/, () => "/schedule-exceptions"],
  [/^\/doctor\/reviews/, () => "/manage-reviews?kind=doctor"],
  [/^\/doctor\/outcomes/, () => "/outcomes"],
  [/^\/doctor\/patients\/([^/?#]+)/, (m) => `/doctor-patient?key=${m[1]}`],
  [/^\/doctor\/patients/, () => "/doctor-patients"],
  [/^\/doctor\/prep[^#]*#([^/?#]+)/, (m) => `/doctor-prep?visit=${m[1]}`],
  [/^\/doctor\/prep/, () => "/doctor-prep"],
  [/^\/doctor\/opinions\/([^/?#]+)/, (m) => `/doctor-opinion?id=${m[1]}`],
  [/^\/doctor\/opinions/, () => "/doctor-opinions"],
  [/^\/doctor\/older-patients/, () => "/older-patients"],
  [/^\/doctor\/quit-support/, () => "/quit-support"],
  [/^\/doctor\/breathing/, () => "/breathing-patients"],
  [/^\/doctor\/mood-sleep/, () => "/mood-sleep"],
  [/^\/doctor\/sugar-care/, () => "/sugar-care"],
  [/^\/doctor\/joint-care/, () => "/joint-care"],
  [/^\/doctor\/procedures/, () => "/doctor-procedures"],
  [/^\/doctor\/exercises/, () => "/doctor-home-plans?kind=exercise"],
  [/^\/doctor\/diet/, () => "/doctor-home-plans?kind=diet"],
  [/^\/doctor\/events\/([^/?#]+)\/desk/, (m) => `/camp-desk?side=doctors&id=${m[1]}`],
  [/^\/doctor\/events\/([^/?#]+)\/results/, (m) => `/event-results?side=doctors&id=${m[1]}`],
  [/^\/doctor\/events/, () => "/host-events?side=doctors"],
  [/^\/doctor\/thank-you-notes/, () => "/thank-you-notes"],
  [/^\/doctor\/quick-replies/, () => "/quick-replies"],
  [/^\/doctor\/report-reviews/, () => "/doctor-reports"],
  [/^\/doctor\/travel-requests/, () => "/travel-requests?area=doctor"],
  [/^\/doctor\/shared-records/, () => "/shared-records"],
  [/^\/doctor\/prescriptions/, () => "/prescriptions"],
  [/^\/doctor\/?$/, () => "/(app)/doctor-home"],
  [/^\/clinic\/front-desk/, () => "/(app)/front-desk"],
  [/^\/clinic\/appointments/, () => "/(app)/clinic-queue"],
  [/^\/clinic\/roster/, () => "/roster"],
  [/^\/clinic\/procedures/, () => "/clinic-procedures"],
  [/^\/clinic\/home-plans/, () => "/clinic-home-plans"],
  [/^\/clinic\/older-patients/, () => "/clinic-older-patients"],
  [/^\/clinic\/quit-support/, () => "/clinic-quit-support"],
  [/^\/clinic\/breathing/, () => "/clinic-breathing"],
  [/^\/clinic\/mood-sleep/, () => "/clinic-mind"],
  [/^\/clinic\/sugar-care/, () => "/clinic-sugar"],
  [/^\/clinic\/joint-care/, () => "/clinic-joints"],
  [/^\/clinic\/events\/([^/?#]+)\/desk/, (m) => `/camp-desk?side=clinics&id=${m[1]}`],
  [/^\/clinic\/events\/([^/?#]+)\/results/, (m) => `/event-results?side=clinics&id=${m[1]}`],
  [/^\/clinic\/events/, () => "/host-events?side=clinics"],
  [/^\/clinic\/travel-requests/, () => "/travel-requests?area=clinic"],
  [/^\/partner\/tourism\/?(?:[?#]|$)/, () => "/partner-requests"],
  [/^\/clinic\/lab-orders/, () => "/lab-orders"],
  [/^\/clinic\/patients\/?$/, () => "/clinic-patients"],
  [/^\/clinic\/reviews/, () => "/manage-reviews?kind=clinic"],
];

/** Opens a DoctorX link (from the inbox, timeline …) in the best place. */
export function openDocbookHref(href: string | null | undefined, title = "DoctorX") {
  if (!href) return;
  const path = docbookPath(href);
  if (path == null) {
    void WebBrowser.openBrowserAsync(href);
    return;
  }
  // Keep the #section so links like /patient/medicines#cabinet can open their own screen.
  let hash = "";
  try {
    hash = new URL(href, API_BASE_URL).hash;
  } catch {
    hash = "";
  }
  for (const [re, to] of NATIVE) {
    const m = re.exec(path + hash) ?? re.exec(path);
    if (m) {
      router.push(to(m));
      return;
    }
  }
  if (isAllowedPortalPath(path)) {
    router.push(webScreenHref(path, title));
    return;
  }
  void WebBrowser.openBrowserAsync(`${API_BASE_URL}${path}`);
}

/** Opens a signed-in web page inside the app. */
export function openWebPage(path: string, title: string) {
  router.push(webScreenHref(path, title));
}
