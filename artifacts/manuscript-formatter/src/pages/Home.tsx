import React, { useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Sparkles, Settings2, Download, Check, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { FileUpload } from "@/components/FileUpload";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const formSchema = z.object({
  trimSizePreset: z.string(),
  trimWidth: z.coerce.number().min(3).max(15),
  trimHeight: z.coerce.number().min(3).max(15),
  marginTop: z.coerce.number().min(0).max(3),
  marginBottom: z.coerce.number().min(0).max(3),
  marginInside: z.coerce.number().min(0).max(3),
  marginOutside: z.coerce.number().min(0).max(3),
  bleed: z.coerce.number().min(0).max(1),
  font: z.string().min(1),
  fontSize: z.coerce.number().min(8).max(24),
  lineSpacing: z.coerce.number().min(1).max(3),
});

type FormValues = z.infer<typeof formSchema>;

const defaultValues: FormValues = {
  trimSizePreset: "6x9",
  trimWidth: 6,
  trimHeight: 9,
  marginTop: 0.75,
  marginBottom: 0.75,
  marginInside: 0.875,
  marginOutside: 0.75,
  bleed: 0,
  font: "Garamond",
  fontSize: 12,
  lineSpacing: 1.5,
};

const FONTS = [
  "Garamond",
  "Times New Roman",
  "Tahoma",
  "Palatino Linotype",
  "Baskerville",
  "Georgia",
  "Custom",
];

const TRIM_PRESETS = [
  { value: "5x8", width: 5, height: 8, label: "5 x 8 in" },
  { value: "5.5x8.5", width: 5.5, height: 8.5, label: "5.5 x 8.5 in" },
  { value: "6x9", width: 6, height: 9, label: "6 x 9 in" },
  { value: "8.5x11", width: 8.5, height: 11, label: "8.5 x 11 in" },
  { value: "Custom", width: 0, height: 0, label: "Custom" },
];

export default function Home() {
  const { toast } = useToast();
  const [manuscript, setManuscript] = useState<File | null>(null);
  const [customFont, setCustomFont] = useState<File | null>(null);
  const [mode, setMode] = useState<"ai" | "manual">("manual");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isFormatting, setIsFormatting] = useState(false);
  const [aiSuggestionLabel, setAiSuggestionLabel] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

  const watchTrimPreset = form.watch("trimSizePreset");
  const watchFont = form.watch("font");

  const handleTrimPresetChange = (value: string) => {
    form.setValue("trimSizePreset", value);
    const preset = TRIM_PRESETS.find(p => p.value === value);
    if (preset && value !== "Custom") {
      form.setValue("trimWidth", preset.width);
      form.setValue("trimHeight", preset.height);
    }
  };

  const handleAnalyze = async () => {
    if (!manuscript) {
      toast({
        title: "Missing manuscript",
        description: "Please upload a .docx file first.",
        variant: "destructive",
      });
      return;
    }

    setIsAnalyzing(true);
    setAiSuggestionLabel(null);

    try {
      const formData = new FormData();
      formData.append("manuscript", manuscript);

      const response = await fetch("/api/manuscript/suggest-settings", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Analysis failed");
      }

      const data = await response.json();
      
      form.reset({
        ...form.getValues(),
        trimWidth: data.trimWidth,
        trimHeight: data.trimHeight,
        marginTop: data.marginTop,
        marginBottom: data.marginBottom,
        marginInside: data.marginInside,
        marginOutside: data.marginOutside,
        bleed: data.bleed,
        fontSize: data.fontSize,
        lineSpacing: data.lineSpacing,
        trimSizePreset: "Custom", // default to custom so precise numbers show
      });

      // Try to match the returned trim size to a preset
      const matchedPreset = TRIM_PRESETS.find(
        p => p.width === data.trimWidth && p.height === data.trimHeight
      );
      if (matchedPreset) {
        form.setValue("trimSizePreset", matchedPreset.value);
      }

      setAiSuggestionLabel(data.suggestedTrimLabel || "Settings optimized for your manuscript.");

      toast({
        title: "Analysis complete",
        description: "We've applied optimal settings based on your manuscript.",
      });

    } catch (error) {
      toast({
        title: "Analysis Error",
        description: "Could not analyze the manuscript. Please set formatting manually.",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (!manuscript) {
      toast({
        title: "Missing manuscript",
        description: "Please upload a .docx file before formatting.",
        variant: "destructive",
      });
      return;
    }

    if (values.font === "Custom" && !customFont) {
      toast({
        title: "Missing font file",
        description: "Please upload a font file or select a standard font.",
        variant: "destructive",
      });
      return;
    }

    setIsFormatting(true);

    try {
      const formData = new FormData();
      formData.append("manuscript", manuscript);
      if (values.font === "Custom" && customFont) {
        formData.append("customFont", customFont);
      }
      
      formData.append("trimWidth", values.trimWidth.toString());
      formData.append("trimHeight", values.trimHeight.toString());
      formData.append("marginTop", values.marginTop.toString());
      formData.append("marginBottom", values.marginBottom.toString());
      formData.append("marginInside", values.marginInside.toString());
      formData.append("marginOutside", values.marginOutside.toString());
      formData.append("bleed", values.bleed.toString());
      formData.append("font", values.font);
      formData.append("fontSize", values.fontSize.toString());
      formData.append("lineSpacing", values.lineSpacing.toString());

      const response = await fetch("/api/manuscript/format", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        let errorMsg = "Formatting failed.";
        try {
          const errData = await response.json();
          errorMsg = errData.error || errorMsg;
        } catch (e) {}
        throw new Error(errorMsg);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "formatted-manuscript.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Success",
        description: "Your manuscript has been formatted and downloaded.",
      });

    } catch (error) {
      toast({
        title: "Formatting Error",
        description: error instanceof Error ? error.message : "An unknown error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsFormatting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-3xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-serif font-medium tracking-tight text-primary">Typesetter</h1>
          <p className="text-muted-foreground text-lg">Professional print-ready formatting for your manuscript.</p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            
            {/* 1. File Upload */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl font-serif">1. Your Manuscript</CardTitle>
                <CardDescription>Upload your raw .docx file.</CardDescription>
              </CardHeader>
              <CardContent>
                <FileUpload
                  accept=".docx"
                  label="Upload .docx file"
                  description="Drag and drop or click to browse"
                  selectedFile={manuscript}
                  onFileSelect={setManuscript}
                />
              </CardContent>
            </Card>

            {/* 2. Formatting Mode */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl font-serif">2. Formatting Strategy</CardTitle>
                <CardDescription>Choose how you want to format your book.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                
                <Tabs value={mode} onValueChange={(v) => setMode(v as "ai" | "manual")} className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="manual" data-testid="tab-manual">Manual Settings</TabsTrigger>
                    <TabsTrigger value="ai" data-testid="tab-ai" className="gap-2">
                      <Sparkles className="w-4 h-4" /> AI Auto-Format
                    </TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="ai" className="mt-6 space-y-4">
                    <div className="bg-muted/40 p-6 rounded-lg border border-border text-center space-y-4">
                      <p className="text-sm text-muted-foreground">
                        Our AI analyzes your manuscript's genre, word count, and structure to recommend the perfect trim size, margins, and typography settings.
                      </p>
                      <Button 
                        type="button" 
                        onClick={handleAnalyze} 
                        disabled={!manuscript || isAnalyzing}
                        data-testid="btn-analyze"
                      >
                        {isAnalyzing ? "Analyzing..." : "Analyze Manuscript"}
                      </Button>
                    </div>

                    {aiSuggestionLabel && (
                      <Alert className="bg-primary/5 border-primary/20">
                        <Check className="h-4 w-4 text-primary" />
                        <AlertTitle>Settings applied</AlertTitle>
                        <AlertDescription>{aiSuggestionLabel}</AlertDescription>
                      </Alert>
                    )}
                  </TabsContent>

                  <TabsContent value="manual" className="mt-6 space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Take full control over every dimension of your book's interior.
                    </p>
                  </TabsContent>
                </Tabs>

                {/* Settings Details (visible in both modes, but populated by AI in AI mode) */}
                <div className="space-y-6 pt-4 border-t border-border">
                  <div className="flex items-center gap-2 mb-4">
                    <Settings2 className="w-5 h-5 text-muted-foreground" />
                    <h3 className="font-medium">Dimensions & Margins</h3>
                  </div>

                  <FormField
                    control={form.control}
                    name="trimSizePreset"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Trim Size</FormLabel>
                        <Select onValueChange={handleTrimPresetChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a trim size" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {TRIM_PRESETS.map((preset) => (
                              <SelectItem key={preset.value} value={preset.value}>
                                {preset.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {watchTrimPreset === "Custom" && (
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="trimWidth"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Width (inches)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="trimHeight"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Height (inches)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <FormField
                      control={form.control}
                      name="marginTop"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Top Margin</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="marginBottom"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Bottom Margin</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="marginInside"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Inside Margin</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="marginOutside"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Outside Margin</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="bleed"
                    render={({ field }) => (
                      <FormItem className="sm:w-1/4">
                        <FormLabel>Bleed (inches)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>

            {/* 3. Typography */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl font-serif">3. Typography</CardTitle>
                <CardDescription>Select the body font and sizing.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                
                <FormField
                  control={form.control}
                  name="font"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel>Body Font</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="grid grid-cols-2 sm:grid-cols-3 gap-3"
                        >
                          {FONTS.map((font) => (
                            <FormItem key={font}>
                              <FormControl>
                                <RadioGroupItem value={font} className="peer sr-only" />
                              </FormControl>
                              <Label
                                htmlFor={font}
                                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer transition-all"
                                style={{ fontFamily: font !== 'Custom' ? font : 'inherit' }}
                              >
                                {font}
                              </Label>
                            </FormItem>
                          ))}
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {watchFont === "Custom" && (
                  <div className="pt-2 animate-in fade-in slide-in-from-top-2">
                    <FileUpload
                      accept=".ttf,.otf"
                      label="Upload Custom Font"
                      description="Supported formats: .ttf, .otf"
                      selectedFile={customFont}
                      onFileSelect={setCustomFont}
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="fontSize"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Font Size (pt)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.5" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="lineSpacing"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Line Spacing</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.1" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex justify-end pt-4">
              <Button 
                type="submit" 
                size="lg" 
                className="w-full sm:w-auto text-base gap-2 h-14 px-8 shadow-sm"
                disabled={isFormatting}
                data-testid="btn-format"
              >
                {isFormatting ? (
                  "Formatting..."
                ) : (
                  <>
                    <Download className="w-5 h-5" />
                    Format & Download PDF
                  </>
                )}
              </Button>
            </div>
            
          </form>
        </Form>
      </div>
    </div>
  );
}
