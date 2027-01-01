/**
 * PageHeader - the shared screen header.
 *
 * Title (h4) + optional count chip + optional action on the top row, with the
 * optional subtitle below consuming the full width. The action never wraps
 * beneath the subtitle, so primary buttons stay anchored top-right on every
 * screen size. Use on every list/manage screen so headers share one language.
 */
import type { ReactNode } from "react";
import { Box, Stack, Typography, Chip } from "@mui/material";
export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Optional count chip shown next to the title. */
  count?: number;
  /** Right-aligned actions (button, search, etc.) on the title row. */
  action?: ReactNode;
}
export const PageHeader = ({ title, subtitle, count, action }: PageHeaderProps) => (
  <Box sx={{ mb: 3 }}>
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 2,
      }}
    >
      <Stack
        direction="row"
        spacing={1.25}
        alignItems="center"
        sx={{ minWidth: 0, flex: 1 }}
      >
        <Typography variant="h4" sx={{ minWidth: 0, lineHeight: 1.2 }}>
          {title}
        </Typography>
        {typeof count === "number" && (
          <Chip
            label={count}
            size="small"
            color="primary"
            variant="outlined"
            sx={{ fontWeight: 700, flexShrink: 0 }}
          />
        )}
      </Stack>
      {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
    </Box>
    {subtitle && (
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ mt: 0.5, width: "100%" }}
      >
        {subtitle}
      </Typography>
    )}
  </Box>
);
