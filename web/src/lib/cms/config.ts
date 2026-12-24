import type {
  CmsConfig,
  CustomEditorComponentDefinition,
  Field,
} from "@sveltia/cms";
import { ANNOTATION_TYPES } from "#constants/annotations";
import { CATEGORY_OPTIONS } from "#constants/categories";
import { COLOR_KEYS } from "#constants/colors";
import { JURISDICTIONS } from "#constants/jurisdictions";
import { DIRECTORY_LANGUAGES } from "#constants/languages";
import { SERVICES } from "#constants/services";
import { formIds } from "#lib/forms/loadForm";
import { formatLanguage } from "#lib/utils/formatLanguage";

const CONTENT = "web/src/content";
const LOGO_FILE_TYPES = ".avif,.gif,.jpeg,.jpg,.png,.svg,.webp";
const MDX_EDITOR_COMPONENTS = ["code-block", "image", "details"];

const jurisdictionOptions = Object.entries(JURISDICTIONS).map(
  ([id, jurisdiction]) => ({ label: jurisdiction.name, value: id }),
);

const languageOptions = DIRECTORY_LANGUAGES.map((language) => ({
  label: formatLanguage(language) ?? language,
  value: language,
}));

const serviceOptions = SERVICES.map((service) => ({
  label: service.title,
  value: service.value,
}));

const annotationField: Field = {
  name: "annotation",
  label: "Title Annotation",
  widget: "select",
  options: [...ANNOTATION_TYPES],
  required: false,
};

const imageField: Field = {
  name: "image",
  label: "Image",
  widget: "image",
  required: false,
  fields: [{ name: "src" }, { name: "alt", label: "Alt Text", required: true }],
};

export const editorComponents: CustomEditorComponentDefinition[] = [
  {
    id: "details",
    label: "Details",
    icon: "expand_circle_down",
    collapsed: true,
    summary: "{{summary}}",
    jsx: { name: "Details" },
    fields: [
      { name: "summary", label: "Summary" },
      { name: "children", label: "Content", widget: "richtext" },
    ],
    onInsert: ({ selectedMarkdown }) => ({ children: selectedMarkdown }),
  },
  {
    id: "costs",
    label: "Costs",
    icon: "payments",
    collapsed: true,
    jsx: { name: "Costs" },
    fields: [
      {
        name: "costs",
        label: "Costs",
        label_singular: "Cost",
        widget: "list",
        collapsed: true,
        summary: "{{title}} ({{amount}} USD)",
        fields: [
          { name: "title", label: "Title" },
          {
            name: "amount",
            label: "Amount",
            widget: "number",
            value_type: "float",
            min: 0,
          },
          {
            name: "required",
            label: "Required",
            widget: "boolean",
            default: true,
          },
        ],
      },
    ],
  },
  {
    id: "form-container",
    label: "Form",
    icon: "assignment",
    collapsed: true,
    summary: "{{formId}}",
    jsx: { name: "FormContainer" },
    fields: [
      { name: "formId", label: "Form", widget: "select", options: formIds },
    ],
  },
  {
    id: "map-embed",
    label: "Map",
    icon: "location_on",
    collapsed: true,
    summary: "{{name}}",
    jsx: { name: "MapEmbed" },
    fields: [
      { name: "name", label: "Name" },
      {
        name: "address",
        label: "Address",
        widget: "object",
        fields: [
          { name: "address1", label: "Address Line 1" },
          { name: "address2", label: "Address Line 2", required: false },
          { name: "city", label: "City" },
          { name: "state", label: "State" },
          { name: "zip", label: "ZIP Code" },
        ],
      },
    ],
  },
  {
    id: "snippet",
    label: "Snippet",
    icon: "content_paste",
    collapsed: true,
    summary: "{{id}}",
    jsx: { name: "Snippet" },
    fields: [
      {
        name: "id",
        label: "Snippet",
        widget: "relation",
        collection: "snippets",
        value_field: "{{slug}}",
        display_fields: ["{{slug}}"],
        search_fields: ["{{slug}}"],
      },
    ],
  },
];

export const cmsConfig: CmsConfig = {
  load_config_file: false,
  editor: { preview: false, assistant: false },
  backend: {
    name: "github",
    repo: "namesakefyi/namesake",
    branch: "main",
    base_url: "https://sveltia-cms-auth.namesake.workers.dev",
    open_authoring: true,
    auth_scope: "public_repo",
    preview_context: "Workers Builds: web",
  },
  site_url: "https://namesake.fyi",
  publish_mode: {
    type: "editorial_workflow",
    stages: ["draft", "pending_review"],
    external_review: true,
  },
  media_folder: "web/public/images",
  public_folder: "/images",
  output: {
    omit_empty_optional_fields: true,
  },
  collections: [
    {
      name: "posts",
      label: "Blog Posts",
      label_singular: "Blog Post",
      folder: `${CONTENT}/posts`,
      preview_path: "/blog/{{slug}}",
      path: "{{slug}}/index",
      extension: "mdx",
      sortable_fields: {
        fields: ["publishDate", "title"],
        default: { field: "publishDate", direction: "descending" },
      },
      fields: [
        { name: "title", label: "Title" },
        { name: "description", label: "Description", widget: "text" },
        {
          name: "showDescription",
          label: "Show Description",
          widget: "boolean",
          default: true,
          required: false,
        },
        {
          name: "publishDate",
          label: "Publish Date",
          widget: "datetime",
          type: "date",
          default: "{{now}}",
        },
        {
          name: "authors",
          label: "Authors",
          widget: "relation",
          collection: "authors",
          display_fields: ["name"],
          search_fields: ["name"],
          multiple: true,
          dropdown_threshold: 0,
          required: false,
        },
        { ...imageField, label: "Cover Image" },
        annotationField,
        {
          name: "body",
          label: "Body",
          widget: "richtext",
          editor_components: MDX_EDITOR_COMPONENTS,
        },
      ],
    },
    {
      name: "guides",
      label: "Guides",
      label_singular: "Guide",
      folder: `${CONTENT}/guides`,
      preview_path: "/guides/{{slug}}",
      extension: "mdx",
      nested: { subfolders: false },
      meta: { path: {} },
      fields: [
        { name: "title", label: "Title" },
        {
          name: "description",
          label: "Description",
          widget: "text",
          required: false,
        },
        {
          name: "category",
          label: "Category",
          widget: "select",
          options: CATEGORY_OPTIONS,
        },
        {
          name: "stub",
          label: "Stub",
          widget: "boolean",
          default: false,
          required: false,
        },
        {
          name: "unlisted",
          label: "Unlisted",
          widget: "boolean",
          default: false,
          required: false,
        },
        { name: "body", label: "Body", widget: "richtext" },
        {
          name: "references",
          label: "References",
          label_singular: "Reference",
          widget: "list",
          required: false,
          collapsed: "auto",
          minimize_collapsed: true,
          summary: "{{fields.title}}",
          fields: [
            { name: "author", label: "Author or organization" },
            { name: "title", label: "Page title" },
            { name: "url", label: "URL", type: "url", required: false },
          ],
        },
      ],
    },
    {
      name: "snippets",
      label: "Snippets",
      label_singular: "Snippet",
      folder: `${CONTENT}/snippets`,
      delete: false,
      slug: { editable: ["create"] },
      show_preview_links: false,
      summary: "{{slug}}",
      extension: "mdx",
      fields: [
        {
          name: "body",
          label: "Body",
          widget: "richtext",
          editor_components: MDX_EDITOR_COMPONENTS,
        },
      ],
    },
    {
      name: "pages",
      label: "Pages",
      label_singular: "Page",
      folder: `${CONTENT}/pages`,
      preview_path: "/{{slug}}",
      extension: "md",
      fields: [
        { name: "title", label: "Title" },
        { name: "description", label: "Description", widget: "text" },
        annotationField,
        {
          name: "color",
          label: "Color",
          widget: "select",
          options: [...COLOR_KEYS],
          required: false,
        },
        {
          name: "body",
          label: "Body",
          widget: "richtext",
          editor_components: ["code-block", "image"],
        },
      ],
    },
    {
      name: "directory",
      label: "Directory",
      label_singular: "Organization",
      folder: `${CONTENT}/directory`,
      preview_path: "/directory/{{slug}}",
      path: "{{slug}}/index",
      extension: "yml",
      identifier_field: "name",
      fields: [
        { name: "name", label: "Name" },
        { name: "description", label: "Description", widget: "text" },
        {
          name: "jurisdictions",
          label: "Jurisdictions",
          widget: "select",
          options: jurisdictionOptions,
          multiple: true,
        },
        { name: "url", label: "Website URL" },
        {
          name: "services",
          label: "Services",
          widget: "select",
          options: serviceOptions,
          multiple: true,
        },
        {
          name: "languages",
          label: "Languages",
          widget: "select",
          options: languageOptions,
          multiple: true,
          default: ["en"],
        },
        {
          name: "officialPartner",
          label: "Official Partner",
          widget: "boolean",
          default: false,
          required: false,
        },
        { name: "email", label: "Email", required: false },
        {
          name: "phone",
          label: "Phone",
          required: false,
          pattern: [
            "^\\d{3}-\\d{3}-\\d{4}(;\\d{1,4})?$",
            "Use the format 555-555-5555, with an optional extension like ;123",
          ],
        },
        {
          name: "logo",
          label: "Logo",
          widget: "image",
          accept: LOGO_FILE_TYPES,
          required: false,
          media_libraries: {
            default: { config: { filename_template: "logo" } },
          },
        },
      ],
    },
    {
      name: "authors",
      label: "Authors",
      label_singular: "Author",
      folder: `${CONTENT}/authors`,
      show_preview_links: false,
      path: "{{slug}}/index",
      extension: "yml",
      identifier_field: "name",
      fields: [
        { name: "name", label: "Name" },
        { name: "pronouns", label: "Pronouns", required: false },
        {
          name: "org",
          label: "Organization",
          widget: "object",
          fields: [
            {
              name: "name",
              label: "Name",
              hint: 'Use "Namesake" for Namesake team members.',
            },
            { name: "role", label: "Role", required: false },
          ],
        },
        { name: "bio", label: "Bio", widget: "text" },
        { name: "avatar", label: "Avatar", widget: "image" },
        {
          name: "socialLinks",
          label: "Social Links",
          widget: "list",
          required: false,
          fields: [
            { name: "name", label: "Name" },
            { name: "url", label: "URL" },
          ],
        },
      ],
    },
    {
      name: "press",
      label: "Press",
      label_singular: "Press Mention",
      folder: `${CONTENT}/press`,
      preview_path: "/press",
      path: "{{slug}}/index",
      extension: "yml",
      sortable_fields: ["date", "title"],
      fields: [
        { name: "title", label: "Title" },
        { name: "outlet", label: "Outlet" },
        { name: "url", label: "URL" },
        { name: "date", label: "Date", widget: "datetime", type: "date" },
        imageField,
      ],
    },
    {
      name: "sponsors",
      label: "Sponsors",
      label_singular: "Sponsor",
      folder: `${CONTENT}/sponsors`,
      preview_path: "/",
      path: "{{slug}}/index",
      extension: "yml",
      identifier_field: "name",
      fields: [
        { name: "name", label: "Name" },
        { name: "url", label: "URL" },
        {
          name: "logo",
          label: "Logo",
          widget: "image",
          accept: LOGO_FILE_TYPES,
        },
      ],
    },
    {
      name: "testimonials",
      label: "Testimonials",
      label_singular: "Testimonial",
      folder: `${CONTENT}/testimonials`,
      show_preview_links: false,
      extension: "yml",
      identifier_field: "date",
      sortable_fields: ["date", "location"],
      fields: [
        { name: "quote", label: "Quote", widget: "text" },
        { name: "location", label: "Location" },
        {
          name: "date",
          label: "Date",
          widget: "datetime",
          type: "date",
        },
      ],
      table_columns: ["quote", "date", "location"],
    },
  ],
};
