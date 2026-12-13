import { useMemo, useRef } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View, type HostInstance } from "react-native";
import { useAppTheme } from "../../../app/theme/AppTheme";
import { isRuntimeError } from "../../../runtime/RuntimeError";
import { AccessiblePressable } from "../../../shared/accessibility/AccessiblePressable";
import { AccessibilityStatus } from "../../../shared/accessibility/AccessibilityStatus";
import { useAccessibilityScreenFocus } from "../../../shared/accessibility/focus";

import { useUsdaSearch } from "../hooks/useUsda";
import { formatUsdaNutrientPreview, usdaFoodAccessibilityLabel, usdaResultMeta, usdaSearchMessage } from "../utils/usdaDisplay";

type Props = {
  query: string;
  setQuery: (query: string) => void;
  onBack: () => void;
  onOpenPreview: (fdcId: number) => void;
};

export function UsdaSearchScreen({ query, setQuery, onBack, onOpenPreview }: Props) {
  const theme = useAppTheme(); const styles = useMemo(() => createStyles(theme), [theme]);
  const headingRef = useRef<HostInstance>(null);
  const results = useUsdaSearch(query);
  const message = usdaSearchMessage({
    query,
    isLoading: results.isLoading,
    isError: results.isError,
    errorCode: isRuntimeError(results.error) ? results.error.code : null,
    resultCount: results.data?.foods.length,
  });
  useAccessibilityScreenFocus({ active: true, routeKey: "usda-search", targetRef: headingRef });

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <AccessiblePressable accessibilityLabel="Back from USDA search" onPress={onBack}>
          <Text style={styles.text}>Back</Text>
        </AccessiblePressable>
        <Text ref={headingRef} accessibilityRole="header" style={styles.title}>Search USDA</Text>
      </View>
      <Text nativeID="usda-search-label" style={styles.fieldLabel}>Search USDA foods</Text>
      <View style={styles.searchRow}>
        <TextInput
          aria-labelledby="usda-search-label"
          value={query}
          onChangeText={setQuery}
          placeholder="Banana, oats, chicken breast"
          style={styles.search}
          autoCapitalize="none"
          returnKeyType="search"
          placeholderTextColor={theme.colors.placeholder}
        />
        <AccessiblePressable
          accessibilityLabel="Clear USDA search"
          disabled={!query}
          onPress={() => setQuery("")}
          pointerEvents={query ? "auto" : "none"}
          style={!query ? styles.clearButtonHidden : undefined}
        >
          <Text style={styles.clearText}>×</Text>
        </AccessiblePressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.results}>
        {message ? results.isError ? (
          <AccessibilityStatus kind="retryable-failure" message={message} retryContext="USDA search" onRetry={() => { void results.refetch(); }} messageStyle={styles.error} />
        ) : <AccessibilityStatus kind={results.isLoading ? "loading" : "empty"} message={message} /> : null}
        {results.data?.foods.map((food) => {
          const nutrientPreview = formatUsdaNutrientPreview(food.nutrient_preview);
          return (
            <AccessiblePressable
              key={food.fdc_id}
              accessibilityLabel={usdaFoodAccessibilityLabel(food)}
              accessibilityHint={food.importable ? "Opens USDA food details before import" : "This USDA result cannot be imported"}
              disabled={!food.importable}
              onPress={() => onOpenPreview(food.fdc_id)}
              style={[styles.resultRow, !food.importable && styles.disabled]}
            >
              <Text style={styles.foodName}>{food.description}</Text>
              <Text style={styles.meta}>{usdaResultMeta(food)}</Text>
              {food.food_category ? <Text style={styles.meta}>{food.food_category}</Text> : null}
              {nutrientPreview ? <Text style={styles.preview}>{nutrientPreview}</Text> : null}
            </AccessiblePressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function createStyles(theme: ReturnType<typeof useAppTheme>) { return StyleSheet.create({
  text: { color: theme.colors.text },
  clearButtonHidden: { opacity: 0 },
  clearText: { color: theme.colors.secondaryText, fontSize: 26, lineHeight: 28 },
  error: { color: theme.colors.errorText },
  disabled: { opacity: 0.5 },
  fieldLabel: { color: theme.colors.text, fontWeight: "700" },
  foodName: { color: theme.colors.text, fontSize: 16, fontWeight: "600" },
  header: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  meta: { color: theme.colors.secondaryText }, preview: { color: theme.colors.text, fontWeight: "600" },
  resultRow: { borderBottomColor: theme.colors.border, borderBottomWidth: 1, gap: 4, paddingVertical: 14 },
  results: { paddingBottom: 24 },
  screen: { backgroundColor: theme.colors.background, flex: 1, gap: 14, padding: 16 },
  search: { color: theme.colors.text, flex: 1, paddingHorizontal: 12, paddingVertical: 11 },
  searchRow: { alignItems: "center", backgroundColor: theme.colors.input, borderColor: theme.colors.border, borderRadius: 6, borderWidth: 1, flexDirection: "row" },
  title: { color: theme.colors.text, fontSize: 24, fontWeight: "700" },
}); }
