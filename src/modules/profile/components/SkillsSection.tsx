/**
 * SkillsSection Component
 * Manages skills (CRUD)
 */

import { useState, useEffect } from "react";
import { Box, Chip, Typography } from "@mui/material";
import { Add, Edit, Delete, Code, AutoAwesome } from "@mui/icons-material";
import { useToast } from "@/contexts/toastContext";
import {
  profileService,
  type Skill,
  type SkillSuggestion,
} from "../services/profileService";
import {
  ConfirmDialog,
  SkeletonLoader,
  SectionCard,
  ResponsiveButton,
  PageHeader,
  EmptyState,
} from "@/common/components";
import { SkillForm } from "./SkillForm";
import { SkillTile } from "./SkillTile";
import { HelperFunctions } from "@/utils/helpers";

interface SkillsSectionProps {
  /** Render without the page header so the section can live inside a drawer. */
  embedded?: boolean;
  /** Called after any create/update/delete so parents can refresh completion. */
  onChange?: () => void;
}

export const SkillsSection = ({
  embedded = false,
  onChange,
}: SkillsSectionProps = {}) => {
  const { showSuccess, showError } = useToast();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [suggestions, setSuggestions] = useState<SkillSuggestion[]>([]);
  const [addingSuggestion, setAddingSuggestion] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [skillToDelete, setSkillToDelete] = useState<Skill | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSkills();
    fetchSuggestions();
  }, []);

  const fetchSkills = async () => {
    try {
      setLoading(true);
      const response = await profileService.getSkills();
      setSkills(response.skills);
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to fetch skills");
    } finally {
      setLoading(false);
    }
  };

  // Suggestions come from technologies on experience/projects and from
  // certifications. Failures here are non-fatal — the skills list still works.
  const fetchSuggestions = async () => {
    try {
      const response = await profileService.getSkillSuggestions();
      setSuggestions(response.suggestions || []);
    } catch {
      setSuggestions([]);
    }
  };

  const handleAcceptSuggestion = async (suggestion: SkillSuggestion) => {
    try {
      setAddingSuggestion(suggestion.name);
      await profileService.addSkill({
        name: suggestion.name,
        category: suggestion.category,
        level: suggestion.level,
      });
      showSuccess(`${suggestion.name} added to your skills`);
      setSuggestions((items) =>
        items.filter((item) => item.name !== suggestion.name),
      );
      await fetchSkills();
      onChange?.();
    } catch (err) {
      showError(
        err instanceof Error ? err.message : "Failed to add suggested skill",
      );
    } finally {
      setAddingSuggestion(null);
    }
  };

  const handleAdd = () => {
    setSelectedSkill(null);
    setFormOpen(true);
  };

  const handleEdit = (skill: Skill) => {
    setSelectedSkill(skill);
    setFormOpen(true);
  };

  const handleDelete = (skill: Skill) => {
    setSkillToDelete(skill);
    setDeleteDialogOpen(true);
  };

  const handleFormSubmit = async (data: any) => {
    try {
      setActionLoading(true);
      if (selectedSkill?._id) {
        await profileService.updateSkill(selectedSkill._id, data);
        showSuccess("Skill updated successfully");
      } else {
        await profileService.addSkill(data);
        showSuccess("Skill added successfully");
      }
      setFormOpen(false);
      setSelectedSkill(null);
      await fetchSkills();
      await fetchSuggestions();
      onChange?.();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to save skill");
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!skillToDelete?._id) return;

    try {
      setActionLoading(true);
      await profileService.deleteSkill(skillToDelete._id);
      showSuccess("Skill deleted successfully");
      setDeleteDialogOpen(false);
      setSkillToDelete(null);
      await fetchSkills();
      await fetchSuggestions();
      onChange?.();
    } catch (err) {
      showError(err instanceof Error ? err.message : "Failed to delete skill");
    } finally {
      setActionLoading(false);
    }
  };

  // Group skills by category, then order the categories by size so the
  // strongest areas lead the page.
  const groupedSkills = Object.entries(
    skills.reduce(
      (acc, skill) => {
        const category = (skill.category || "Other").toLowerCase();
        (acc[category] ||= []).push(skill);
        return acc;
      },
      {} as Record<string, Skill[]>,
    ),
  ).sort(([, a], [, b]) => b.length - a.length);

  return (
    <Box>
      {!embedded && (
        <PageHeader
          title="Skills"
          subtitle="Manage your skills and expertise"
          count={skills.length}
          action={
            <ResponsiveButton collapseBreakpoint="sm" icon={<Add />} onClick={handleAdd}>
              Add Skill
            </ResponsiveButton>
          }
        />
      )}
      {embedded && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            mb: 2.5,
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
            {skills.length} {skills.length === 1 ? "skill" : "skills"}
          </Typography>
          <ResponsiveButton
            collapseBreakpoint="sm"
            icon={<Add />}
            onClick={handleAdd}
            size="small"
          >
            Add Skill
          </ResponsiveButton>
        </Box>
      )}

      {suggestions.length > 0 && (
        <Box sx={{ mb: 3 }}>
          <SectionCard
            title="Suggested skills"
            count={suggestions.length}
            icon={<AutoAwesome color="primary" />}
          >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Matching skills found in the technologies and certifications on
              your profile. Add the ones you want — nothing is added
              automatically.
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              {suggestions.map((suggestion) => (
                <Box
                  key={suggestion.name}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    flexWrap: "wrap",
                    p: 1.25,
                    borderRadius: 1.5,
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 170 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {suggestion.name}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: "block" }}
                    >
                      {suggestion.evidence?.[0] ||
                        (suggestion.source === "certification"
                          ? "From your certifications"
                          : "From your technologies")}
                      {suggestion.evidence?.length > 1
                        ? ` +${suggestion.evidence.length - 1} more`
                        : ""}
                    </Typography>
                  </Box>
                  <Chip
                    label={suggestion.category}
                    size="small"
                    variant="outlined"
                  />
                  <Chip
                    label={HelperFunctions.capitalizeString(
                      suggestion.level.toLowerCase(),
                    )}
                    size="small"
                    color="primary"
                    variant="outlined"
                  />
                  <ResponsiveButton
                    size="small"
                    icon={<Add />}
                    onClick={() => handleAcceptSuggestion(suggestion)}
                    disabled={addingSuggestion === suggestion.name}
                  >
                    Add
                  </ResponsiveButton>
                </Box>
              ))}
            </Box>
          </SectionCard>
        </Box>
      )}

      {loading ? (
        <SkeletonLoader
          variant="grouped"
          count={2}
          itemsPerGroup={8}
          minItemWidth={190}
          gap={3}
        />
      ) : skills.length === 0 ? (
        <EmptyState
          icon={<Code />}
          title="No skills yet"
          description="Add the skills and technologies you work with, grouped by category."
          onClick={handleAdd}
        />
      ) : (
        // One card per category; the tiles inside are dense enough that a
        // category of 12 skills costs roughly the height a single old card did.
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              lg: "repeat(2, minmax(0, 1fr))",
            },
            gap: 3,
            alignItems: "start",
          }}
        >
          {groupedSkills.map(([category, categorySkills]) => (
            <SectionCard
              key={category}
              title={HelperFunctions.capitalizeString(category)}
              count={categorySkills.length}
              icon={<Code color="primary" />}
            >
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fill, minmax(190px, 1fr))",
                  gap: 1.5,
                }}
              >
                {categorySkills.map((skill) => (
                  <SkillTile
                    key={skill._id}
                    skill={skill}
                    actions={[
                      {
                        label: "Edit",
                        icon: <Edit fontSize="small" />,
                        onClick: () => handleEdit(skill),
                      },
                      {
                        label: "Delete",
                        icon: <Delete fontSize="small" />,
                        color: "error",
                        dividerBefore: true,
                        onClick: () => handleDelete(skill),
                      },
                    ]}
                  />
                ))}
              </Box>
            </SectionCard>
          ))}
        </Box>
      )}

      <SkillForm
        open={formOpen}
        skill={selectedSkill}
        onClose={() => {
          setFormOpen(false);
          setSelectedSkill(null);
        }}
        onSubmit={handleFormSubmit}
        loading={actionLoading}
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete Skill"
        message={`Are you sure you want to delete "${skillToDelete?.name}"?`}
        confirmText="Delete"
        cancelText="Cancel"
        confirmColor="error"
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setDeleteDialogOpen(false);
          setSkillToDelete(null);
        }}
        loading={actionLoading}
      />
    </Box>
  );
};
