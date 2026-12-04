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
import { extractErrorMessage } from '../../utils/errorExtractor';
import { ArrowLeft, Send, Sparkles, AlertCircle, RefreshCw } from 'lucide-react';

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

  // 4. Validation and error state
  const [formErrors, setFormErrors] = useState<{
    title?: string;
    description?: string;
    category?: string;
    subcategory?: string;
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
    setFormErrors((prev) => ({ ...prev, category: undefined, subcategory: undefined }));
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
      const newTicket = await createTicketMutation.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        categoryId: parseInt(selectedCategoryId, 10),
        subCategoryId: parseInt(selectedSubCategoryId, 10),
      });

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

          {/* Dynamic Priority Inheritance Preview Banner */}
          {selectedSubCategory && (
            <div className="flex items-center justify-between rounded-lg bg-blue-50/70 border border-blue-200 px-4 py-2.5 text-xs text-blue-900">
              <span className="flex items-center gap-1.5 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                Automated Default Priority:
              </span>
              <Badge variant={getPriorityBadgeVariant(selectedSubCategory.defaultPriority)} size="sm">
                {selectedSubCategory.defaultPriority}
              </Badge>
            </div>
          )}

          <Textarea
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

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/requests')}
              disabled={createTicketMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createTicketMutation.isPending}
              leftIcon={
                createTicketMutation.isPending ? (
                  <Spinner size="sm" className="text-white" />
                ) : (
                  <Send className="w-4 h-4" />
                )
              }
            >
              {createTicketMutation.isPending ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
