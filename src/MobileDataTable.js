import { ScrollView, StyleSheet, Text, View } from "react-native";

/**
 * Web .data-table benzeri yatay kaydirilabilir tablo (React Native).
 */
export function DataTable({ columns, rows, minWidth = 520 }) {
  return (
    <ScrollView
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator
      style={t.scroll}
    >
      <View style={[t.table, { minWidth }]}>
        <View style={[t.row, t.headerRow]}>
          {columns.map((col) => (
            <View
              key={col.key}
              style={[t.cell, { width: col.width }, col.headerStyle]}
            >
              <Text style={t.th} numberOfLines={2}>
                {col.label}
              </Text>
            </View>
          ))}
        </View>
        {rows.map((row, ri) => (
          <View key={row.id ?? ri} style={t.row}>
            {columns.map((col) => (
              <View
                key={col.key}
                style={[t.cell, { width: col.width }, col.cellStyle]}
              >
                {col.render ? (
                  col.render(row)
                ) : (
                  <Text style={t.td} numberOfLines={2}>
                    {row[col.key] ?? "—"}
                  </Text>
                )}
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const t = StyleSheet.create({
  scroll: { marginTop: 4 },
  table: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    overflow: "hidden",
  },
  row: { flexDirection: "row" },
  headerRow: { backgroundColor: "#f8fafc" },
  cell: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#e5e7eb",
    justifyContent: "center",
  },
  th: {
    fontSize: 11,
    fontWeight: "700",
    color: "#374151",
  },
  td: {
    fontSize: 12,
    color: "#111827",
    fontWeight: "500",
  },
});
