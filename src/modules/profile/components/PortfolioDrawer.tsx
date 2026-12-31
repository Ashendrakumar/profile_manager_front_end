/**
 * PortfolioDrawer
 * Manage the public portfolio from the My Profile hub without leaving the page:
 * generate the shareable link, open/copy it and control its visibility.
 */

import { useEffect, useState } from "react";
import { alpha, Box, Chip, Divider, Stack, Typography } from "@mui/material";
import {
  CheckCircleRounded,
  ContentCopy,
  Launch,
  Public,
} from "@mui/icons-material";
import { SideDrawer } from "@/common/components/SideDrawer";
import {
  Select,
  ResponsiveButton,
  type SelectOption,
} from "@/common/components";
import { useAuth } from "@/contexts";
import { useToast } from "@/contexts/toastContext";
import type { User as UserType } from "@/modules/auth";
import { settingsService } from "@/modules/settings/services/settingsService";
import { profileService } from "../services/profileService";

const VISIBILITY_OPTIONS: SelectOption[] = [
  { label: "Public — anyone with the link", value: "public" },
  { label: "Private — hidden from everyone", value: "private" },
];

interface PortfolioDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Called once a portfolio link has been generated. */
  onGenerated?: () => void;
}

export const PortfolioDrawer = ({
  open,
  onClose,
  onGenerated,
}: PortfolioDrawerProps) => {
  const { user, updateUser } = useAuth();
  const { showSuccess, showError } = useToast();

  const portfolio = user?.portfolio;
  const link = portfolio?.link || "";
  const generated = Boolean(portfolio?.isGenerated && link);

  const [generating, setGenerating] = useState(false);
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [visibilityLoading, setVisibilityLoading] = useState(false);

  // Load the current privacy choice whenever the drawer opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setVisibilityLoading(true);
    settingsService
      .getSettings()
      .then((response) => {
        if (!cancelled) {
          setVisibility(response.settings.privacy.portfolioVisibility);
        }
      })
      .catch(() => {
        /* non-fatal — keep the last known value */
      })
      .finally(() => {
        if (!cancelled) setVisibilityLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleGenerate = async () => {
    try {
      setGenerating(true);
      const response = await profileService.generatePortfolioLink();
      const nextLink = response?.data?.link;
      if (!nextLink) {
        showError("Could not generate a portfolio link");
        return;
      }
      if (user) {
        updateUser({
          ...(user as UserType),
          portfolio: { link: nextLink, isGenerated: true },
        });
      }
      showSuccess("Portfolio link generated");
      onGenerated?.();
    } catch (err) {
      showError(
        (err as { message?: string })?.message ||
          "Failed to generate portfolio link",
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      showSuccess("Portfolio link copied");
    } catch {
      showError("Could not copy the link");
    }
  };

  const handleVisibilityChange = async (value: "public" | "private") => {
    const previous = visibility;
    setVisibility(value);
    try {
      await settingsService.updateSettings({
        privacy: { portfolioVisibility: value },
      });
      showSuccess("Portfolio visibility updated");
    } catch (err) {
      setVisibility(previous);
      showError(
        (err as { message?: string })?.message ||
          "Failed to update portfolio visibility",
      );
    }
  };

  return (
    <SideDrawer
      open={open}
      onClose={generating ? undefined : onClose}
      title="Portfolio"
      subTitle="Your public portfolio link and visibility"
      loading={generating}
      width={480}
    >
      <Stack spacing={3} sx={{ pt: 1 }}>
        {generated || link ? (
          <Box
            sx={{
              p: 2,
              borderRadius: 2,
              border: "1px solid",
              borderColor: "primary.main",
              bgcolor: (t) => alpha(t.palette.primary.main, 0.06),
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <CheckCircleRounded color="primary" fontSize="small" />
              <Typography variant="subtitle2" fontWeight={700}>
                Portfolio link ready
              </Typography>
              <Chip
                label={visibility === "private" ? "Private" : "Public"}
                size="small"
                color={visibility === "private" ? "default" : "success"}
                variant="outlined"
              />
            </Stack>
            <Typography
              variant="body2"
              sx={{
                wordBreak: "break-all",
                color: "text.secondary",
                mb: 2,
              }}
            >
              {link}
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <ResponsiveButton
                icon={<Launch fontSize="small" />}
                variant="contained"
                onClick={() =>
                  window.open(link, "_blank", "noopener,noreferrer")
                }
              >
                Open portfolio
              </ResponsiveButton>
              <ResponsiveButton
                icon={<ContentCopy fontSize="small" />}
                variant="outlined"
                onClick={handleCopy}
              >
                Copy link
              </ResponsiveButton>
            </Stack>
          </Box>
        ) : (
          <Box
            sx={{
              p: 2,
              borderRadius: 2,
              border: "1.5px dashed",
              borderColor: "divider",
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <Public color="action" fontSize="small" />
              <Typography variant="subtitle2" fontWeight={700}>
                No portfolio link yet
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Generate a shareable portfolio built from your profile —
              experience, projects, education, skills, certifications and
              contact details. Your profile needs to be at least 60% complete.
            </Typography>
            <ResponsiveButton
              icon={<Public fontSize="small" />}
              variant="contained"
              onClick={handleGenerate}
              disabled={generating}
            >
              Generate portfolio link
            </ResponsiveButton>
          </Box>
        )}

        <Divider />

        <Box>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.5 }}>
            Visibility
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
            Control whether visitors with the link can open your portfolio.
          </Typography>
          <Select
            label="Portfolio Visibility"
            value={visibility}
            options={VISIBILITY_OPTIONS}
            disabled={visibilityLoading}
            onChange={(event) =>
              handleVisibilityChange(
                event.target.value as "public" | "private",
              )
            }
          />
        </Box>
      </Stack>
    </SideDrawer>
  );
};
