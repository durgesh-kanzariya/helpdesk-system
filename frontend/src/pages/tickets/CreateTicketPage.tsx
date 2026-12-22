import React from 'react';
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
import { useCreateTicketForm } from '../../hooks/useCreateTicketForm';
import { extractErrorMessage } from '../../utils/errorExtractor';

export const CreateTicketPage: React.FC = () => {
  const {
    prefill,
    catalog: { activeCategories, isLoading, isError, error, refetch },
    selectedCategory,
    activeSubcategories,
    selectedSubCategory,
    state: {
      title, description, selectedCategoryId, selectedSubCategoryId,
      customFields, isSafetyHazard, selectedFiles, isUploadingFiles,
      formErrors, serverError, isSubmitting,
    },
    actions: {
      setTitle, setDescription, setSelectedSubCategoryId, setCustomFields,
      setIsSafetyHazard, setSelectedFiles, setFormErrors, setServerError,
      handleCategoryChange, handleSubmit, navigate,
    },
  } = useCreateTicketForm();

  const categoryOptions = activeCategories.map((c) => ({ value: String(c.id), label: c.name }));
  const subCategoryOptions = activeSubcategories.map((s) => ({
    value: String(s.id),
    label: `${s.name} (Default: ${s.defaultPriority})`,
  }));

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        breadcrumb="Workspace / New Ticket"
        title="Submit Support Request"
        description="Provide complete details about your request. Initial ticket priority is automatically assigned by the service catalog rules."
        actions={
          <Button variant="outline" onClick={() => navigate('/requests')} leftIcon={<ArrowLeft className="w-4 h-4" />}>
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
          <Button variant="outline" size="sm" onClick={() => refetch()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
            Retry
          </Button>
        </Alert>
      )}

      {!isLoading && !isError && activeCategories.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
          <h3 className="text-sm font-semibold text-slate-800">No Services Available</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            There are currently no active service categories available for ticket submission. Please contact your system administrator.
          </p>
        </div>
      )}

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
            disabled={isSubmitting}
            helperText={`${title.length}/200 characters. Be concise and descriptive.`}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              data-testid="create-ticket-category"
              label="Service Category"
              value={selectedCategoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
              options={categoryOptions}
              error={formErrors.category}
              disabled={isSubmitting}
              required
              helperText="Top-level organizational department"
            />
            <Select
              data-testid="create-ticket-subcategory"
              label="Specific Subcategory"
              value={selectedSubCategoryId}
              onChange={(e) => {
                setSelectedSubCategoryId(e.target.value);
                setFormErrors((prev) => ({ ...prev, subcategory: undefined }));
              }}
              options={subCategoryOptions}
              error={formErrors.subcategory}
              disabled={isSubmitting}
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
              disabled={isSubmitting}
              onChange={(key, val) => {
                setCustomFields((prev) => ({ ...prev, [key]: val }));
                if (formErrors.customFields?.[key]) {
                  setFormErrors((prev) => ({ ...prev, customFields: { ...prev.customFields, [key]: '' } }));
                }
              }}
            />
          )}

          <SafetyHazardSection
            defaultPriority={selectedSubCategory?.defaultPriority}
            isSafetyHazard={isSafetyHazard}
            disabled={isSubmitting}
            onToggleSafetyHazard={setIsSafetyHazard}
          />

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
            disabled={isSubmitting}
            helperText={`${description.length}/10,000 characters. Markdown or plain text formatting supported.`}
          />

          <PendingAttachmentsPicker
            files={selectedFiles}
            disabled={isSubmitting || isUploadingFiles}
            onAddFiles={(files) => setSelectedFiles((prev) => [...prev, ...files])}
            onRemoveFile={(idx) => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
          />

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => navigate('/requests')} disabled={isSubmitting || isUploadingFiles}>
              Cancel
            </Button>
            <Button
              data-testid="create-ticket-submit"
              type="submit"
              disabled={isSubmitting || isUploadingFiles}
              leftIcon={isSubmitting || isUploadingFiles ? <Spinner size="sm" className="text-white" /> : <Send className="w-4 h-4" />}
            >
              {isUploadingFiles ? 'Uploading Attachments...' : isSubmitting ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
