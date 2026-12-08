import React from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { useI18n } from "@/localization/I18nProvider";
import { describeError } from "@/utils/errors-ui";
import { Button, EmptyState, ErrorState, Skeleton, type IconName } from "@/components/ui";
import { spacing as tokenSpacing } from "@/theme/tokens";

interface PagedQuery<T> {
  items: T[];
  isPending: boolean;
  isError: boolean;
  error: unknown;
  isRefetching: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
  refetch: () => unknown;
}

/** Virtualized, cursor-paginated list with loading / error / empty states and pull-to-refresh. */
export function PagedList<T extends { id: string }>({
  query,
  renderItem,
  emptyTitle,
  emptyBody,
  emptyIcon,
  header,
  emptyAction,
}: {
  query: PagedQuery<T>;
  renderItem: (item: T) => React.ReactElement;
  emptyTitle: string;
  emptyBody?: string;
  emptyIcon?: IconName;
  header?: React.ReactElement;
  emptyAction?: React.ReactElement;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const s = theme.spacing ?? tokenSpacing;
  const { t } = useI18n();

  if (query.isPending) {
    return (
      <View style={{ padding: s.lg }}>
        <Skeleton />
      </View>
    );
  }

  if (query.isError && query.items.length === 0) {
    return <ErrorState message={describeError(query.error, t)} onRetry={() => { void query.refetch(); }} />;
  }

  return (
    <FlatList
      data={query.items}
      keyExtractor={(i) => i.id}
      renderItem={({ item }) => renderItem(item)}
      ListHeaderComponent={header}
      contentContainerStyle={{ padding: s.lg, gap: s.sm, flexGrow: 1 }}
      style={{ backgroundColor: colors.bg }}
      ListEmptyComponent={<EmptyState icon={emptyIcon} title={emptyTitle} body={emptyBody} action={emptyAction} />}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => {
            void query.refetch();
          }}
          tintColor={colors.primary}
        />
      }
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) {
          void query.fetchNextPage();
        }
      }}
      ListFooterComponent={
        query.hasNextPage ? (
          <Button
            title={t("common.loadMore")}
            variant="text"
            loading={query.isFetchingNextPage}
            onPress={() => {
              void query.fetchNextPage();
            }}
          />
        ) : undefined
      }
      initialNumToRender={10}
      windowSize={7}
    />
  );
}