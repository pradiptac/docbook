import { useEffect, useState } from "react";
import { RefreshControl, ScrollView } from "react-native";
import { router } from "expo-router";
import { Field, LinkButton, ListRow, Muted, RowGroup, Screen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstShort } from "@/lib/format";
import { useLoad } from "@/lib/use-load";
import { webScreenHref } from "@/lib/web-session";

/** Clinic patient registry with search; details open the web record. */
export default function ClinicPatientsScreen() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [q]);
  const reg = useLoad(() => api.getClinicRegistry({ q: query || undefined, page }), [query, page], {
    fallback: "Could not load patients.",
  });
  const r = reg.data;

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Field placeholder="Search by name or phone" value={q} onChangeText={setQ} autoCorrect={false} />
      <ScrollView
        refreshControl={<RefreshControl refreshing={reg.refreshing} onRefresh={() => void reg.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <StateView
          loading={reg.loading}
          error={reg.error}
          onRetry={() => void reg.reload()}
          empty={Boolean(r && r.patients.length === 0)}
          emptyText={query ? "No patients match." : "Patients appear here after their first visit."}
        >
          {r ? (
            <>
              <Muted>
                {r.matched} of {r.total} patients
              </Muted>
              <RowGroup>
                {r.patients.map((p) => (
                  <ListRow
                    key={p.key}
                    icon="person-outline"
                    title={p.name}
                    subtitle={[
                      p.phone,
                      `${p.visits} visit${p.visits === 1 ? "" : "s"}`,
                      p.lastVisit ? `last ${formatIstShort(p.lastVisit)}` : null,
                      p.upcoming ? `${p.upcoming} upcoming` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    external
                    onPress={() => router.push(webScreenHref(`/clinic/patients/${encodeURIComponent(p.key)}`, p.name))}
                  />
                ))}
              </RowGroup>
              {r.pages > 1 ? (
                <ScrollView horizontal contentContainerStyle={{ gap: 16, justifyContent: "center", flexGrow: 1 }}>
                  {page > 1 ? <LinkButton label="‹ Previous" onPress={() => setPage(page - 1)} /> : null}
                  <Muted>
                    Page {r.page} of {r.pages}
                  </Muted>
                  {page < r.pages ? <LinkButton label="Next ›" onPress={() => setPage(page + 1)} /> : null}
                </ScrollView>
              ) : null}
            </>
          ) : null}
        </StateView>
      </ScrollView>
    </Screen>
  );
}
