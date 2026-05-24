import React, { useCallback, useState } from "react";
import { UploadCloud, File, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  accept?: string;
  onFileSelect: (file: File | null) => void;
  selectedFile: File | null;
  label: string;
  description?: string;
}

export function FileUpload({ accept, onFileSelect, selectedFile, label, description }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (accept && !file.name.endsWith(accept)) {
        // Simple accept check for .docx etc. Real app might need better mime type checking
        alert(`Please upload a ${accept} file.`);
        return;
      }
      onFileSelect(file);
    }
  }, [accept, onFileSelect]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileSelect(e.target.files[0]);
    }
  }, [onFileSelect]);

  if (selectedFile) {
    return (
      <div className="border border-border rounded-md p-4 bg-muted/30 flex items-center justify-between">
        <div className="flex items-center gap-3 overflow-hidden">
          <File className="text-primary h-8 w-8 flex-shrink-0" />
          <div className="truncate">
            <p className="text-sm font-medium text-foreground truncate">{selectedFile.name}</p>
            <p className="text-xs text-muted-foreground">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onFileSelect(null)}
          className="p-2 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground transition-colors"
          data-testid={`button-remove-file-${label.replace(/\s+/g, '-').toLowerCase()}`}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "border-2 border-dashed rounded-md p-8 text-center cursor-pointer transition-colors",
        isDragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/20"
      )}
      onClick={() => document.getElementById(`file-upload-${label}`)?.click()}
      data-testid={`dropzone-${label.replace(/\s+/g, '-').toLowerCase()}`}
    >
      <input
        id={`file-upload-${label}`}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleFileInput}
      />
      <div className="flex flex-col items-center gap-2">
        <div className="p-3 bg-muted rounded-full">
          <UploadCloud className="h-6 w-6 text-muted-foreground" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">{label}</p>
          {description && <p className="text-xs text-muted-foreground mt-1">{description}</p>}
        </div>
      </div>
    </div>
  );
}
