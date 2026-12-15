import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Spinner } from '../../components/common/Spinner';
import { Alert } from '../../components/common/Alert';
import { useCatalogTree } from '../../hooks/useCatalog';
import { useCreateTicket } from '../../hooks/useTickets';
import { ticketsApi } from '../../api/ticketsApi';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { ArrowLeft, Send, Sparkles, AlertCircle, RefreshCw, Paperclip, X } from 'lucide-react';

export const CreateTicketPage: React.FC = () => {
  const navigate = useNavigate();

  // 1. Fetch live service catalog tree from backend
  const { data: catalogTree, isLoading, isError, error, refetch } = useCatalogTree();

  // 2. Ticket creation mutation
  const createTicketMutation = useCreateTicket();

  // Filter only active categories and their active subcategories
  const activeCategories = (catalogTree || [])
    .filter((c) => c.isActive)
    .map((c) => ({
      ...c,
      subcategories: c.subcategories.filter((s) => s.isActive),
    }))
    .filter((c) => c.subcategories.length > 0);

  // 3. Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState<string>('');
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [isSafetyHazard, setIsSafetyHazard] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);

  // 4. Validation and error state
  const [formErrors, setFormErrors] = useState<{
    title?: string;
    description?: string;
    category?: string;
    subcategory?: string;
    customFields?: Record<string, string>;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // Synchronize default selections when active categories are loaded
  useEffect(() => {
    if (activeCategories.length > 0) {
      // If current selected category is no longer valid, default to first active category
      const targetCat =
        activeCategories.find((c) => String(c.id) === selectedCategoryId) ||
        activeCategories[0];

      if (targetCat) {
        setSelectedCategoryId(String(targetCat.id));

        // Validate subcategory
        const currentSubValid = targetCat.subcategories.some(
          (s) => String(s.id) === selectedSubCategoryId
        );
        const firstSub = targetCat.subcategories[0];
        if (!currentSubValid && firstSub) {
          setSelectedSubCategoryId(String(firstSub.id));
        }
      }
    } else {
      setSelectedCategoryId('');
      setSelectedSubCategoryId('');
    }
  }, [catalogTree]);

  const selectedCategory = activeCategories.find((c) => String(c.id) === selectedCategoryId);
  const activeSubcategories = selectedCategory?.subcategories || [];
  const selectedSubCategory = activeSubcategories.find(
    (s) => String(s.id) === selectedSubCategoryId
  );

  const categoryOptions = activeCategories.map((c) => ({
    value: String(c.id),
    label: c.name,
  }));

  const subCategoryOptions = activeSubcategories.map((s) => ({
    value: String(s.id),
    label: `${s.name} (Default: ${s.defaultPriority})`,
  }));

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCatId = e.target.value;
    setSelectedCategoryId(newCatId);
    setCustomFields({});
    setFormErrors((prev) => ({
      ...prev,
      category: undefined,
      subcategory: undefined,
      customFields: undefined,
    }));
    const newCat = activeCategories.find((c) => String(c.id) === newCatId);
    if (newCat && newCat.subcategories.length > 0) {
      setSelectedSubCategoryId(String(newCat.subcategories[0]?.id));
    } else {
      setSelectedSubCategoryId('');
    }
  };

  const handleSubCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedSubCategoryId(e.target.value);
    setFormErrors((prev) => ({ ...prev, subcategory: undefined }));
  };

  const validateForm = (): boolean => {
    const errors: typeof formErrors = {};
    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();

    if (!trimmedTitle) {
      errors.title = 'Ticket subject is required.';
    } else if (trimmedTitle.length > 200) {
      errors.title = 'Ticket subject cannot exceed 200 characters.';
    }

    if (!trimmedDesc) {
      errors.description = 'Detailed description is required.';
    } else if (trimmedDesc.length > 10000) {
      errors.description = 'Detailed description cannot exceed 10,000 characters.';
    }

    const catIdNum = parseInt(selectedCategoryId, 10);
    if (isNaN(catIdNum) || catIdNum <= 0) {
      errors.category = 'Please select a valid service category.';
    }

    const subIdNum = parseInt(selectedSubCategoryId, 10);
    if (isNaN(subIdNum) || subIdNum <= 0) {
      errors.subcategory = 'Please select a valid subcategory.';
    } else if (
      selectedCategory &&
      !selectedCategory.subcategories.some((s) => s.id === subIdNum)
    ) {
      errors.subcategory = 'The selected subcategory does not belong to the category.';
    }

    const schema = selectedCategory?.fieldSchema || [];
    const customFieldErrors: Record<string, string> = {};
    for (const field of schema) {
      if (field.required && !(customFields[field.key] || '').trim()) {
        customFieldErrors[field.key] = `${field.label} is required.`;
      }
    }
    if (Object.keys(customFieldErrors).length > 0) {
      errors.customFields = customFieldErrors;
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (!validateForm()) {
      return;
    }

    try {
      const schema = selectedCategory?.fieldSchema || [];
      const payloadCustomFields: Record<string, string> = {};
      for (const field of schema) {
        const val = (customFields[field.key] || '').trim();
        if (val) payloadCustomFields[field.key] = val;
      }

      const newTicket = await createTicketMutation.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        categoryId: parseInt(selectedCategoryId, 10),
        subCategoryId: parseInt(selectedSubCategoryId, 10),
        customFields: Object.keys(payloadCustomFields).length > 0 ? payloadCustomFields : undefined,
        isSafetyHazard,
      });

      if (selectedFiles.length > 0) {
        setIsUploadingFiles(true);
        for (const file of selectedFiles) {
          try {
            await ticketsApi.addAttachment(newTicket.id, file);
          } catch {
            // Ticket is already created; user can retry failed attachment on detail page
          }
        }
        setIsUploadingFiles(false);
      }

      // Navigate to the newly created ticket's detail view
      navigate(`/requests/${newTicket.id}`);
    } catch (err: unknown) {
      setServerError(extractErrorMessage(err));
    }
  };

  const getPriorityBadgeVariant = (priority?: string): 'default' | 'primary' | 'warning' | 'danger' => {
    switch (priority) {
      case 'Critical':
        return 'danger';
      case 'High':
        return 'warning';
      case 'Medium':
        return 'primary';
      case 'Low':
      default:
        return 'default';
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        breadcrumb="Employee Workspace / New Ticket"
        title="Submit Support Request"
        description="Provide complete details about your request. Initial ticket priority is automatically assigned by the service catalog rules."
        actions={
          <Button
            variant="outline"
            onClick={() => navigate('/requests')}
            leftIcon={<ArrowLeft className="w-4 h-4" />}
          >
            Back to Requests
          </Button>
        }
      />

      {/* Global Server / Submission Error Alert */}
      {serverError && (
        <Alert
          variant="error"
          title="Submission Failed"
          onClose={() => setServerError(null)}
        >
          {serverError}
        </Alert>
      )}

      {/* Loading Catalog State */}
      {isLoading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 flex flex-col items-center justify-center space-y-3">
          <Spinner size="md" />
          <p className="text-xs text-slate-500">Loading service catalog...</p>
        </div>
      )}

      {/* Error Loading Catalog State */}
      {isError && (
        <Alert variant="error" className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Failed to load service categories: {extractErrorMessage(error)}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Retry
          </Button>
        </Alert>
      )}

      {/* Empty State when no active categories exist */}
      {!isLoading && !isError && activeCategories.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
          <h3 className="text-sm font-semibold text-slate-800">No Services Available</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            There are currently no active service categories available for ticket submission. Please contact your system administrator.
          </p>
        </div>
      )}

      {/* Main Ticket Form */}
      {!isLoading && !isError && activeCategories.length > 0 && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <Input
            data-testid="create-ticket-title"
            label="Ticket Subject"
            placeholder="Brief summary of the technical issue or service request"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (formErrors.title) setFormErrors((prev) => ({ ...prev, title: undefined }));
              if (serverError) setServerError(null);
            }}
            error={formErrors.title}
            maxLength={200}
            required
            disabled={createTicketMutation.isPending}
            helperText={`${title.length}/200 characters. Be concise and descriptive.`}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              data-testid="create-ticket-category"
              label="Service Category"
              value={selectedCategoryId}
              onChange={handleCategoryChange}
              options={categoryOptions}
              error={formErrors.category}
              disabled={createTicketMutation.isPending}
              required
              helperText="Top-level organizational department"
            />
            <Select
              data-testid="create-ticket-subcategory"
              label="Specific Subcategory"
              value={selectedSubCategoryId}
              onChange={handleSubCategoryChange}
              options={subCategoryOptions}
              error={formErrors.subcategory}
              disabled={createTicketMutation.isPending}
              required
              helperText="Specific service item requested"
            />
          </div>

          {/* Category-Specific Dynamic Fields (e.g. Building, Floor, Room) */}
          {selectedCategory?.fieldSchema && selectedCategory.fieldSchema.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                {selectedCategory.name} Details
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {selectedCategory.fieldSchema.map((field) => (
                  <Input
                    key={field.key}
                    label={field.label}
                    required={field.required}
                    value={customFields[field.key] || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomFields((prev) => ({ ...prev, [field.key]: val }));
                      if (formErrors.customFields?.[field.key]) {
                        setFormErrors((prev) => ({
                          ...prev,
                          customFields: {
                            ...prev.customFields,
                            [field.key]: '',
                          },
                        }));
                      }
                    }}
                    error={formErrors.customFields?.[field.key] || undefined}
                    disabled={createTicketMutation.isPending}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Dynamic Priority Inheritance Preview Banner */}
          {selectedSubCategory && (
            <div className="flex items-center justify-between rounded-lg bg-blue-50/70 border border-blue-200 px-4 py-2.5 text-xs text-blue-900">
              <span className="flex items-center gap-1.5 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                Automated Default Priority:
              </span>
              <Badge variant={getPriorityBadgeVariant(isSafetyHazard && (selectedSubCategory.defaultPriority === 'Low' || selectedSubCategory.defaultPriority === 'Medium') ? 'High' : selectedSubCategory.defaultPriority)} size="sm">
                {isSafetyHazard && (selectedSubCategory.defaultPriority === 'Low' || selectedSubCategory.defaultPriority === 'Medium')
                  ? 'High (Safety Hazard)'
                  : selectedSubCategory.defaultPriority}
              </Badge>
            </div>
          )}

          {/* Safety Hazard Flag */}
          <label className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 cursor-pointer">
            <input
              data-testid="create-ticket-safety-hazard"
              type="checkbox"
              checked={isSafetyHazard}
              onChange={(e) => setIsSafetyHazard(e.target.checked)}
              className="mt-0.5 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
              disabled={createTicketMutation.isPending}
            />
            <span>
              <strong className="font-semibold block">This is a safety hazard</strong>
              <span className="text-amber-800/90">
                e.g. water leak near electrical wiring, exposed wires, spark, or fire/slip risk (automatically sets at least High priority).
              </span>
            </span>
          </label>

          <Textarea
            data-testid="create-ticket-description"
            label="Detailed Description"
            placeholder="Include step-by-step reproduction instructions, affected equipment serial numbers, or error messages..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (formErrors.description) setFormErrors((prev) => ({ ...prev, description: undefined }));
              if (serverError) setServerError(null);
            }}
            error={formErrors.description}
            rows={6}
            maxLength={10000}
            required
            disabled={createTicketMutation.isPending}
            helperText={`${description.length}/10,000 characters. Markdown or plain text formatting supported.`}
          />

          {/* Optional Supporting Attachments */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Supporting Attachments (Optional)
              </span>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                <span>Attach Files</span>
                <input
                  type="file"
                  multiple
                  accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.docx,.xlsx"
                  className="hidden"
                  disabled={createTicketMutation.isPending || isUploadingFiles}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = '';
                    if (files.length > 0) {
                      setSelectedFiles((prev) => [...prev, ...files]);
                    }
                  }}
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-400">
              Attach photos, screenshots, or documents (max 5 MB each; .png, .jpg, .webp, .pdf, .txt, .docx, .xlsx).
            </p>
            {selectedFiles.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {selectedFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                  >
                    <span className="text-slate-700 truncate">
                      {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-slate-400 hover:text-rose-600 p-0.5"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/requests')}
              disabled={createTicketMutation.isPending || isUploadingFiles}
            >
              Cancel
            </Button>
            <Button
              data-testid="create-ticket-submit"
              type="submit"
              disabled={createTicketMutation.isPending || isUploadingFiles}
              leftIcon={
                createTicketMutation.isPending || isUploadingFiles ? (
                  <Spinner size="sm" className="text-white" />
                ) : (
                  <Send className="w-4 h-4" />
                )
              }
            >
              {isUploadingFiles
                ? 'Uploading Attachments...'
                : createTicketMutation.isPending
                ? 'Submitting...'
                : 'Submit Request'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
