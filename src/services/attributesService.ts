import attributesData from "../attributes.json";
import {
  Attribute,
  AttributeGroup,
  AttributeGroupKey,
  AttributePlanState,
  AttributesData,
  HideZeroStarByGroup,
} from "../types/Attribute";

const data = attributesData as AttributesData;

const ATTRIBUTE_GROUPS: AttributeGroup[] = [
  {
    key: "basic",
    label: "Basic",
    attributes: [...data.primaryAttributes],
  },
  {
    key: "offense",
    label: "Offense",
    attributes: [...data.offenseAttributes],
  },
  {
    key: "defense",
    label: "Defense",
    attributes: [...data.defenseAttributes],
  },
  {
    key: "secondary",
    label: "Secondary",
    attributes: [...data.secondaryAttributes],
  },
];

const DEFAULT_PLAN_STATE: AttributePlanState = {
  stars: 0,
};

export const getDefaultAttributePlanState = (): AttributePlanState => ({
  ...DEFAULT_PLAN_STATE,
});

export const getDefaultHideZeroStarByGroup = (): HideZeroStarByGroup => ({
  basic: false,
  offense: false,
  defense: false,
  secondary: false,
});

export const getAttributeGroups = (): AttributeGroup[] => {
  return ATTRIBUTE_GROUPS.map((group) => ({
    ...group,
    attributes: [...group.attributes],
  }));
};

export const getAllAttributes = (): Attribute[] => {
  return ATTRIBUTE_GROUPS.flatMap((group) => group.attributes);
};

export const getAttributesByCategory = (category: string): Attribute[] => {
  switch (category) {
    case "basic":
    case "primary":
      return [...data.primaryAttributes];
    case "offense":
      return [...data.offenseAttributes];
    case "defense":
      return [...data.defenseAttributes];
    case "secondary":
      return [...data.secondaryAttributes];
    default:
      return getAllAttributes();
  }
};

export const getAttributeById = (id: number): Attribute | undefined => {
  return getAllAttributes().find((attribute) => attribute.id === id);
};

export const clampStars = (stars: number): number => {
  if (!Number.isFinite(stars)) return 0;
  return Math.min(3, Math.max(0, Math.trunc(stars)));
};

export const getOrderedGroupKeys = (): AttributeGroupKey[] => {
  return ["basic", "offense", "defense", "secondary"];
};
