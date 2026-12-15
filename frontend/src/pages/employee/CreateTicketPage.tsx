import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, AlertCircle, RefreshCw, Sparkles } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';
import { Button } from '../../components/common/Button';
import { Spinner } from '../../components/common/Spinner';
import { Alert } from '../../components/common/Alert';
import { CustomFieldsFormSection } from '../../components/tickets/create/CustomFieldsFormSection';
import { SafetyHazardSection } from '../../components/tickets/create/SafetyHazardSection';
import { PendingAttachmentsPicker } from '../../components/tickets/create/PendingAttachmentsPicker';
import { useCatalogTree } from '../../hooks/useCatalog';
import { useCreateTicket } from '../../hooks/useTickets';
import { ticketsApi } from '../../api/ticketsApi';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { AiSuggestedTicketDto } from '../../types';

export const CreateTicketPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = (location.state as { prefill?: AiSuggestedTicketDto } | null)?.prefill;
  const hasAppliedPrefill = useRef(false);

  const { data: catalogTree, isLoading, isError, error, refetch } = useCatalogTree();
  const createTicketMutation = useCreateTicket();

  const activeCategories = (catalogTree || [])
    .filter((c) => c.isActive)
    .map((c) => ({
      ...c,
      subcategories: c.subcategories.filter((s) => s.isActive),
    }))
    .filter((c) => c.subcategories.length > 0);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState<string>('');
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [isSafetyHazard, setIsSafetyHazard] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);

  const [formErrors, setFormErrors] = useState<{
    title?: string;
    description?: string;
    category?: string;
    subcategory?: string;
    customFields?: Record<string, string>;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (prefill && !hasAppliedPrefill.current) {
      hasAppliedPrefill.current = true;
      setTitle(prefill.title || '');
      setDescription(prefill.description || '');
      setIsSafetyHazard(Boolean(prefill.isSafetyHazard));
      if (prefill.customFields) {
        setCustomFields(prefill.customFields);
      }
    }
  }, [prefill]);

  useEffect(() => {
    if (activeCategories.length > 0) {
      const prefillCat =
        prefill?.categoryId
          ? activeCategories.find((c) => c.id === prefill.categoryId)
          : undefined;
      const targetCat =
        prefillCat ||
        activeCategories.find((c) => String(c.id) === selectedCategoryId) ||
        activeCategories[0];

      if (targetCat) {
        setSelectedCategoryId(String(targetCat.id));
        const prefillSubValid =
          prefill?.subCategoryId &&
          targetCat.subcategories.some((s) => s.id === prefill.subCategoryId);
        const currentSubValid = targetCat.subcategories.some(
          (s) => String(s.id) === selectedSubCategoryId
        );
        const firstSub = targetCat.subcategories[0];
        if (prefillSubValid) {
          setSelectedSubCategoryId(String(prefill!.subCategoryId));
        } else if (!currentSubValid && firstSub) {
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

    if (!validateForm()) return;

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

      navigate(`/requests/${newTicket.id}`);
    } catch (err: unknown) {
      setServerError(extractErrorMessage(err));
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

      {prefill && (
        <Alert variant="info" title="Pre-filled from AI Assistant">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 shrink-0" />
            Please review the suggested details, category, and location fields before submitting.
          </span>
        </Alert>
      )}

      {serverError && (
        <Alert variant="error" title="Submission Failed" onClose={() => setServerError(null)}>
          {serverError}
        </Alert>
      )}

      {isLoading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 flex flex-col items-center justify-center space-y-3">
          <Spinner size="md" />
          <p className="text-xs text-slate-500">Loading service catalog...</p>
        </div>
      )}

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

      {!isLoading && !isError && activeCategories.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
          <h3 className="text-sm font-semibold text-slate-800">No Services Available</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            There are currently no active service categories available for ticket submission. Please
            contact your system administrator.
          </p>
        </div>
      )}

      {!isLoading && !isError && activeCategories.length > 0 && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
        >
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

          {selectedCategory?.fieldSchema && (
            <CustomFieldsFormSection
              categoryName={selectedCategory.name}
              fieldSchema={selectedCategory.fieldSchema}
              values={customFields}
              errors={formErrors.customFields}
              disabled={createTicketMutation.isPending}
              onChange={(key, val) => {
                setCustomFields((prev) => ({ ...prev, [key]: val }));
                if (formErrors.customFields?.[key]) {
                  setFormErrors((prev) => ({
                    ...prev,
                    customFields: { ...prev.customFields, [key]: '' },
                  }));
                }
              }}
            />
          )}

          <SafetyHazardSection
            defaultPriority={selectedSubCategory?.defaultPriority}
            isSafetyHazard={isSafetyHazard}
            disabled={createTicketMutation.isPending}
            onToggleSafetyHazard={setIsSafetyHazard}
          />

          <Textarea
            data-testid="create-ticket-description"
            label="Detailed Description"
            placeholder="Include step-by-step reproduction instructions, affected equipment serial numbers, or error messages..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (formErrors.description) {
                setFormErrors((prev) => ({ ...prev, description: undefined }));
              }
              if (serverError) setServerError(null);
            }}
            error={formErrors.description}
            rows={6}
            maxLength={10000}
            required
            disabled={createTicketMutation.isPending}
            helperText={`${description.length}/10,000 characters. Markdown or plain text formatting supported.`}
          />

          <PendingAttachmentsPicker
            files={selectedFiles}
            disabled={createTicketMutation.isPending || isUploadingFiles}
            onAddFiles={(files) => setSelectedFiles((prev) => [...prev, ...files])}
            onRemoveFile={(idx) =>
              setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
            }
          />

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
