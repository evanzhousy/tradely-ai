import { Checkbox } from "@tradely/ui/components/checkbox";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@tradely/ui/components/field";
import { Input } from "@tradely/ui/components/input";
import {
	NativeSelect,
	NativeSelectOption,
} from "@tradely/ui/components/native-select";
import { Textarea } from "@tradely/ui/components/textarea";
import { type ReactNode, useId } from "react";
import {
	TOOL_CATEGORIES,
	TOOL_SUPPORT_LABELS,
	TOOL_TIMING,
	type ToolSubmissionInput,
	toolSubmissionSchema,
} from "@/domain/tools";

/** What is in the form: the category starts empty so that the sender has to choose one. */
export type ToolDraft = Omit<ToolSubmissionInput, "category"> & {
	category: ToolSubmissionInput["category"] | "";
};
export type ToolDraftErrors = Partial<Record<keyof ToolDraft, string>>;

export const emptyToolDraft: ToolDraft = {
	name: "",
	url: "",
	category: "",
	summary: "",
	detail: "",
	options: "unconfirmed",
	timing: "not-stated",
	mcp: "unconfirmed",
	api: "unconfirmed",
	freePlan: false,
	price: "",
	relationship: "maker",
};

export function checkToolDraft(
	draft: ToolDraft,
):
	| { data: ToolSubmissionInput; errors?: undefined }
	| { data?: undefined; errors: ToolDraftErrors } {
	const result = toolSubmissionSchema.safeParse(draft);
	if (result.success) return { data: result.data };
	const errors: ToolDraftErrors = {};
	for (const issue of result.error.issues) {
		const field = issue.path[0] as keyof ToolDraft;
		errors[field] ??=
			field === "category" ? "Choose a category." : issue.message;
	}
	return { errors };
}

const support = Object.entries(TOOL_SUPPORT_LABELS);
const categories: [string, string][] = [
	["", "Choose a category"],
	...Object.entries(TOOL_CATEGORIES).map(([id, category]): [string, string] => [
		id,
		category.name,
	]),
];
const timings = Object.entries(TOOL_TIMING);
const relationships = [
	["maker", "I make it or work for the company"],
	["user", "I use it or know it"],
] as const;

export function ToolFields({
	value,
	onChange,
	errors,
	disabled,
}: {
	value: ToolDraft;
	onChange: (value: ToolDraft) => void;
	errors: ToolDraftErrors;
	disabled: boolean;
}) {
	const id = useId();
	const set = <Key extends keyof ToolDraft>(key: Key, next: ToolDraft[Key]) =>
		onChange({ ...value, [key]: next });

	const field = (
		key: keyof ToolDraft,
		label: string,
		control: ReactNode,
		hint?: string,
		className?: string,
	) => (
		<Field data-invalid={Boolean(errors[key])} className={className}>
			<FieldLabel id={`${id}-${key}-label`} htmlFor={`${id}-${key}`}>
				{label}
			</FieldLabel>
			{control}
			{hint ? (
				<FieldDescription id={`${id}-${key}-hint`}>{hint}</FieldDescription>
			) : null}
			{errors[key] ? (
				<FieldError id={`${id}-${key}-error`}>{errors[key]}</FieldError>
			) : null}
		</Field>
	);
	const text = (key: "name" | "url" | "summary" | "detail" | "price") => ({
		id: `${id}-${key}`,
		name: key,
		value: value[key],
		disabled,
		"aria-invalid": errors[key] ? true : undefined,
		"aria-describedby": `${id}-${key}-hint${errors[key] ? ` ${id}-${key}-error` : ""}`,
	});
	const select = (
		key: "category" | "options" | "timing" | "mcp" | "api" | "relationship",
		options: readonly (readonly [string, string])[],
	) => (
		<NativeSelect
			id={`${id}-${key}`}
			name={key}
			aria-labelledby={`${id}-${key}-label`}
			className="w-full"
			disabled={disabled}
			value={value[key]}
			// The options come from the same lists as the types.
			onChange={(event) => set(key, event.target.value as never)}
		>
			{options.map(([option, label]) => (
				<NativeSelectOption key={option} value={option}>
					{label}
				</NativeSelectOption>
			))}
		</NativeSelect>
	);

	return (
		<div lang="en" className="grid gap-6 sm:grid-cols-2">
			{field(
				"name",
				"Name",
				<Input
					{...text("name")}
					maxLength={60}
					autoComplete="off"
					onChange={(event) => set("name", event.target.value)}
				/>,
				"As the tool writes it.",
			)}
			{field(
				"url",
				"Address",
				<Input
					{...text("url")}
					inputMode="url"
					maxLength={300}
					autoComplete="off"
					placeholder="https://"
					onChange={(event) => set("url", event.target.value)}
				/>,
				"The tool's own site, without a referral code.",
			)}
			{field("category", "Category", select("category", categories))}
			{field(
				"relationship",
				"Your connection to it",
				select("relationship", relationships),
			)}
			{field(
				"summary",
				"One-line summary",
				<Input
					{...text("summary")}
					maxLength={140}
					autoComplete="off"
					onChange={(event) => set("summary", event.target.value)}
				/>,
				"What it does, in 20 to 140 characters. No return claims.",
				"sm:col-span-2",
			)}
			{field(
				"detail",
				"Description",
				<Textarea
					{...text("detail")}
					maxLength={700}
					className="min-h-28"
					onChange={(event) => set("detail", event.target.value)}
				/>,
				"Two or three sentences on what it covers and who it is for.",
				"sm:col-span-2",
			)}
			{field("options", "Covers US options", select("options", support))}
			{field("timing", "Data timing", select("timing", timings))}
			{field("mcp", "MCP server", select("mcp", support))}
			{field("api", "API", select("api", support))}
			{field(
				"price",
				"Price",
				<Input
					{...text("price")}
					maxLength={60}
					autoComplete="off"
					onChange={(event) => set("price", event.target.value)}
				/>,
				"The lowest useful price, such as “Free; from $29/mo”.",
			)}
			<Checkbox.Root
				isSelected={value.freePlan}
				isDisabled={disabled}
				onChange={(selected: boolean) => set("freePlan", selected)}
				className="self-start sm:mt-8"
			>
				<Checkbox.Content className="flex min-h-9 cursor-pointer items-center gap-3 text-sm">
					<Checkbox.Control>
						<Checkbox.Indicator />
					</Checkbox.Control>
					It has a free plan, not only a trial
				</Checkbox.Content>
			</Checkbox.Root>
		</div>
	);
}
