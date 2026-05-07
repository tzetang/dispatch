import { z } from "zod";

export const ACSchema = z.object({
  id: z.string().regex(/^AC-\d+$/, "AC id must match AC-<n>"),
  description: z.string().min(1),
});

export const TaskSchema = z.object({
  id: z.string(),
  description: z.string().min(1),
  order: z.number().int().min(0),
});

// Accept common aliases models use, normalize to canonical values
const normalizeKind = (v: string): "impl" | "test" => {
  const s = v.toLowerCase();
  if (s === "impl" || s === "implementation" || s === "source" || s === "src") return "impl";
  if (s === "test" || s === "spec" || s === "tests" || s === "testing") return "test";
  return "impl";
};

export const ArtifactSchema = z.object({
  path: z.string().min(1),
  kind: z.string().transform(normalizeKind),
});

export const TestRefSchema = z.object({
  file: z.string(),
  testName: z.string().optional(),
});

export const ManifestSchema = z.object({
  changeName: z.string().regex(/^[a-z0-9-]+$/, "changeName must be kebab-case"),
  acs: z.array(ACSchema).min(1),
  tasks: z.array(TaskSchema).min(1),
  artifacts: z.array(ArtifactSchema),
  acCoverage: z.record(z.string(), z.array(TestRefSchema).min(1)),
}).superRefine((data, ctx) => {
  for (const ac of data.acs) {
    const refs = data.acCoverage[ac.id];
    if (!refs || refs.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `AC ${ac.id} has no test coverage in acCoverage`,
        path: ["acCoverage"],
      });
    }
  }
});

export type AC = z.infer<typeof ACSchema>;
export type Task = z.infer<typeof TaskSchema>;
export type Artifact = z.infer<typeof ArtifactSchema>;
export type TestRef = z.infer<typeof TestRefSchema>;
export type Manifest = z.infer<typeof ManifestSchema>;

export function validateManifest(raw: unknown): Manifest {
  return ManifestSchema.parse(raw);
}
