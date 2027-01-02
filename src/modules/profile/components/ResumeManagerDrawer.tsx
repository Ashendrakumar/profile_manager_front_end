/**
 * ResumeManagerDrawer
 * Manage the user's resumes in the shared SideDrawer: generate a PDF from the
 * profile using a template, upload a PDF/DOC/DOCX, set-primary and delete.
 * Actions are immediate (no footer Save) — each call returns the updated list,
 * which is pushed up via `onChange`.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  alpha,
} from "@mui/material";
import {
  AutoAwesome,
  CheckCircle,
  Delete,
  Description,
  Download,
  Star,
  StarBorder,
} from "@mui/icons-material";
import { SideDrawer } from "@/common/components/SideDrawer";
import { ResumeUpload } from "@/common/components";
import { useToast } from "@/contexts/toastContext";
import {
  profileService,
  type ResumeItem,
  type ResumeTemplate,
} from "../services/profileService";

interface Props {
  open: boolean;
  onClose: () => void;
  resumes: ResumeItem[];
  onChange: (resumes: ResumeItem[]) => void;
}

// Shown immediately and used as a fallback if the templates endpoint fails.
const FALLBACK_TEMPLATES: ResumeTemplate[] = [
  {
    id: "classic",
    name: "Classic",
    description: "Timeless centered header with serif typography.",
  },
  {
    id: "modern",
    name: "Modern",
    description: "Bold accent header band with clean section headings.",
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Airy, understated layout with generous spacing.",
  },
  {
    id: "compact",
    name: "Compact (ATS)",
    description: "Dense single-column layout optimized for ATS parsing.",
  },
];

const errorMessage = (err: unknown, fallback: string) => {
  if (
    err &&
    typeof err === "object" &&
    "message" in err &&
    typeof (err as { message?: unknown }).message === "string"
  ) {
    return (err as { message: string }).message;
  }
  return err instanceof Error ? err.message : fallback;
};

// ---------------------------------------------------------------------------
// Mini sample previews for the template picker
// ---------------------------------------------------------------------------

const Bar = ({
  w = "100%",
  h = 3,
  c = "#cbd5e1",
  mt = 0,
}: {
  w?: string | number;
  h?: number;
  c?: string;
  mt?: number | string;
}) => (
  <Box
    sx={{
      width: w,
      height: h,
      borderRadius: "1px",
      bgcolor: c,
      mt,
      flexShrink: 0,
    }}
  />
);

const Paper = ({ children }: { children: ReactNode }) => (
  <Box
    sx={{
      width: 62,
      height: 84,
      flexShrink: 0,
      bgcolor: "#fff",
      borderRadius: 0.75,
      border: "1px solid",
      borderColor: "divider",
      boxShadow: "0 1px 3px rgba(15,23,42,.14)",
      overflow: "hidden",
      p: "6px",
      display: "flex",
      flexDirection: "column",
    }}
  >
    {children}
  </Box>
);

const TemplatePreview = ({ id }: { id: string }) => {
  if (id === "modern") {
    return (
      <Paper>
        <Box
          sx={{
            bgcolor: "#0f4c40",
            margin: "-6px -6px 0",
            px: "6px",
            py: "7px",
            display: "flex",
            flexDirection: "column",
            gap: "3px",
          }}
        >
          <Bar w="62%" h={5} c="#ffffff" />
          <Bar w="42%" h={3} c="#a7d7c9" />
          <Bar w="82%" h={2.5} c="#cfe8e0" mt="1px" />
        </Box>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "3px", mt: "5px" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: "3px" }}>
            <Box sx={{ width: 4, height: 4, bgcolor: "#0f7a5f", borderRadius: "1px" }} />
            <Bar w="34%" h={3} c="#0f7a5f" />
          </Box>
          <Bar w="100%" />
          <Bar w="92%" />
          <Bar w="85%" />
          <Bar w="30%" h={3} c="#0f7a5f" mt="2px" />
          <Bar w="100%" />
          <Bar w="88%" />
        </Box>
      </Paper>
    );
  }

  if (id === "minimal") {
    return (
      <Paper>
        <Bar w="58%" h={5} c="#1f2937" />
        <Bar w="36%" h={2.5} c="#9ca3af" mt="4px" />
        <Box sx={{ height: "1px", bgcolor: "#d1d5db", mt: "7px" }} />
        <Bar w="28%" h={2.5} c="#6b7280" mt="8px" />
        <Bar w="100%" mt="5px" />
        <Bar w="86%" />
        <Bar w="30%" h={2.5} c="#6b7280" mt="8px" />
        <Bar w="100%" mt="5px" />
        <Bar w="90%" />
        <Bar w="60%" />
      </Paper>
    );
  }

  if (id === "compact") {
    return (
      <Paper>
        <Bar w="48%" h={5} c="#111827" />
        <Bar w="34%" h={2.5} c="#4b5563" mt="2px" />
        <Bar w="88%" h={2} c="#9ca3af" mt="2px" />
        <Box sx={{ height: "1px", bgcolor: "#111827", mt: "3px" }} />
        <Bar w="30%" h={2.5} c="#111827" mt="4px" />
        <Bar w="100%" h={2} mt="2px" />
        <Bar w="96%" h={2} />
        <Bar w="92%" h={2} />
        <Bar w="26%" h={2.5} c="#111827" mt="3px" />
        <Bar w="100%" h={2} mt="2px" />
        <Bar w="94%" h={2} />
        <Bar w="98%" h={2} />
        <Bar w="88%" h={2} />
      </Paper>
    );
  }

  // classic
  return (
    <Paper>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "3px",
        }}
      >
        <Bar w="56%" h={5} c="#111827" />
        <Bar w="38%" h={2.5} c="#6b7280" />
        <Bar w="72%" h={2} c="#9ca3af" />
      </Box>
      <Box sx={{ height: "1px", bgcolor: "#111827", mt: "5px" }} />
      <Box sx={{ height: "0.5px", bgcolor: "#111827", mt: "1.5px" }} />
      <Bar w="34%" h={3} c="#111827" mt="7px" />
      <Bar w="100%" mt="4px" />
      <Bar w="92%" />
      <Bar w="30%" h={3} c="#111827" mt="6px" />
      <Bar w="100%" mt="4px" />
      <Bar w="86%" />
      <Bar w="70%" />
    </Paper>
  );
};

const SectionLabel = ({ children }: { children: ReactNode }) => (
  <Typography
    variant="caption"
    color="text.secondary"
    sx={{
      fontWeight: 700,
      letterSpacing: "0.05em",
      textTransform: "uppercase",
      display: "block",
      mb: 1.25,
    }}
  >
    {children}
  </Typography>
);

export const ResumeManagerDrawer = ({ open, onClose, resumes, onChange }: Props) => {
  const { showSuccess, showError } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [templates, setTemplates] = useState<ResumeTemplate[]>(FALLBACK_TEMPLATES);
  const [selectedTemplate, setSelectedTemplate] = useState("classic");
  const [makePrimary, setMakePrimary] = useState(true);
  const [generating, setGenerating] = useState(false);

  const resumesRef = useRef(resumes);
  resumesRef.current = resumes;

  useEffect(() => {
    if (!open) return;
    let active = true;

    // Default the "primary" toggle based on whether one already exists.
    setMakePrimary(!resumesRef.current.some((r) => r.isPrimary));

    profileService
      .getResumeTemplates()
      .then((res) => {
        if (!active) return;
        if (Array.isArray(res.templates) && res.templates.length > 0) {
          setTemplates(res.templates);
          setSelectedTemplate((prev) =>
            res.templates.some((t) => t.id === prev) ? prev : res.templates[0].id,
          );
        }
      })
      .catch(() => {
        /* keep fallback templates */
      });

    return () => {
      active = false;
    };
  }, [open]);

  const handleGenerate = async () => {
    if (generating) return;
    try {
      setGenerating(true);
      const res = await profileService.generateResume(selectedTemplate, makePrimary);
      onChange(res.resumes);
      showSuccess("Resume generated successfully");
    } catch (err) {
      showError(errorMessage(err, "Failed to generate resume"));
    } finally {
      setGenerating(false);
    }
  };

  const handleSetPrimary = async (id: string) => {
    try {
      setBusyId(id);
      const res = await profileService.setPrimaryResume(id);
      onChange(res.resumes);
      showSuccess("Primary resume updated");
    } catch (err) {
      showError(errorMessage(err, "Failed to update primary resume"));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setBusyId(id);
      const res = await profileService.deleteResume(id);
      onChange(res.resumes);
      showSuccess("Resume deleted");
    } catch (err) {
      showError(errorMessage(err, "Failed to delete resume"));
    } finally {
      setBusyId(null);
    }
  };

  const templateName = (templateId?: string) => {
    if (!templateId) return "";
    return templates.find((t) => t.id === templateId)?.name || templateId;
  };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="Manage resumes"
      subTitle="Generate from your profile or upload your own"
      width={560}
    >
      {/* ── Generate from profile ── */}
      <SectionLabel>Generate from your profile</SectionLabel>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
        Pick a template — we&apos;ll build a PDF from your portfolio data.
      </Typography>

      <Box
        role="radiogroup"
        aria-label="Resume templates"
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
          gap: 1.25,
        }}
      >
        {templates.map((t) => {
          const selected = selectedTemplate === t.id;
          return (
            <Box
              key={t.id}
              role="radio"
              aria-checked={selected}
              tabIndex={0}
              onClick={() => setSelectedTemplate(t.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedTemplate(t.id);
                }
              }}
              sx={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                p: 1.25,
                borderRadius: 2,
                border: "1.5px solid",
                borderColor: selected ? "primary.main" : "divider",
                bgcolor: selected
                  ? (theme) => alpha(theme.palette.primary.main, 0.05)
                  : "transparent",
                cursor: "pointer",
                transition: "border-color .15s, background-color .15s",
                "&:hover": {
                  borderColor: selected ? "primary.main" : "text.disabled",
                },
                "&:focus-visible": {
                  outline: "2px solid",
                  outlineColor: "primary.main",
                  outlineOffset: 1,
                },
              }}
            >
              <TemplatePreview id={t.id} />
              <Box sx={{ minWidth: 0, pr: selected ? 2 : 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {t.name}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", lineHeight: 1.35, mt: 0.25 }}
                >
                  {t.description}
                </Typography>
              </Box>
              {selected && (
                <CheckCircle
                  color="primary"
                  sx={{ position: "absolute", top: 6, right: 6, fontSize: 18 }}
                />
              )}
            </Box>
          );
        })}
      </Box>

      <FormControlLabel
        sx={{ mt: 1, mb: 1.5, alignItems: "flex-start" }}
        control={
          <Checkbox
            size="small"
            checked={makePrimary}
            onChange={(e) => setMakePrimary(e.target.checked)}
            sx={{ py: 0.25, mt: 0.25 }}
          />
        }
        label={
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              Set as primary resume
            </Typography>
            <Typography variant="caption" color="text.secondary">
              The primary resume is what visitors download from your portfolio.
            </Typography>
          </Box>
        }
      />

      <Button
        variant="contained"
        fullWidth
        onClick={handleGenerate}
        disabled={generating}
        startIcon={
          generating ? <CircularProgress size={16} color="inherit" /> : <AutoAwesome />
        }
      >
        {generating ? "Generating…" : "Generate resume"}
      </Button>

      <Divider sx={{ my: 2.5 }}>
        <Typography variant="caption" color="text.secondary">
          OR UPLOAD YOUR OWN
        </Typography>
      </Divider>

      <ResumeUpload onSuccess={onChange} onUploaded={onChange} />

      <Typography
        variant="caption"
        color="text.secondary"
        sx={{
          fontWeight: 700,
          letterSpacing: "0.05em",
          textTransform: "uppercase",
          display: "block",
          mt: 3,
          mb: 1.5,
        }}
      >
        Your resumes ({resumes.length})
      </Typography>

      {resumes.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
          No resumes yet — generate one above or upload your own.
        </Typography>
      ) : (
        <Stack spacing={1.5}>
          {resumes.map((resume) => {
            const busy = busyId === resume._id;
            const isGenerated = resume.source === "generated";
            return (
              <Box
                key={resume._id}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  p: 1.5,
                  borderRadius: 2,
                  border: "1px solid",
                  borderColor: resume.isPrimary ? "primary.main" : "divider",
                  bgcolor: resume.isPrimary
                    ? (t) => alpha(t.palette.primary.main, 0.06)
                    : "transparent",
                }}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    flexShrink: 0,
                    borderRadius: 1.5,
                    display: "grid",
                    placeItems: "center",
                    bgcolor: resume.isPrimary
                      ? "primary.main"
                      : (t) => alpha(t.palette.text.secondary, 0.08),
                  }}
                >
                  <Description
                    fontSize="small"
                    sx={{ color: resume.isPrimary ? "common.white" : "text.secondary" }}
                  />
                </Box>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography variant="body2" noWrap sx={{ fontWeight: 500, maxWidth: 190 }}>
                      {resume.fileName}
                    </Typography>
                    {resume.isPrimary && (
                      <Chip label="Primary" size="small" color="primary" sx={{ height: 18, fontSize: "0.65rem" }} />
                    )}
                    {isGenerated && (
                      <Chip
                        label={`Generated${templateName(resume.template) ? ` · ${templateName(resume.template)}` : ""}`}
                        size="small"
                        variant="outlined"
                        sx={{ height: 18, fontSize: "0.62rem" }}
                      />
                    )}
                  </Stack>
                </Box>

                <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                  <Tooltip title="Download">
                    <IconButton
                      size="small"
                      component="a"
                      href={resume.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Download fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title={resume.isPrimary ? "Primary resume" : "Set as primary"}>
                    <span>
                      <IconButton
                        size="small"
                        color={resume.isPrimary ? "warning" : "default"}
                        disabled={busy || resume.isPrimary}
                        onClick={() => handleSetPrimary(resume._id)}
                      >
                        {busy ? (
                          <CircularProgress size={16} />
                        ) : resume.isPrimary ? (
                          <Star fontSize="small" />
                        ) : (
                          <StarBorder fontSize="small" />
                        )}
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <span>
                      <IconButton
                        size="small"
                        color="error"
                        disabled={busy}
                        onClick={() => handleDelete(resume._id)}
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>
              </Box>
            );
          })}
        </Stack>
      )}
    </SideDrawer>
  );
};
