import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCatalogTree } from './useCatalog';
import { useCreateTicket } from './useTickets';
import { ticketsApi } from '../api/ticketsApi';
import { extractErrorMessage } from '../utils/errorExtractor';
import { AiSuggestedTicketDto } from '../types';

export interface CreateTicketFormErrors {
  title?: string;
  description?: string;
  category?: string;
  subcategory?: string;
  customFields?: Record<string, string>;
}

export function useCreateTicketForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = (location.state as { prefill?: AiSuggestedTicketDto } | null)?.prefill;
  const hasAppliedPrefill = useRef(false);

  const { data: catalogTree, isLoading, isError, error, refetch } = useCatalogTree();
  const createTicketMutation = useCreateTicket();

  const activeCategories = (catalogTree || [])
    .filter((c) => c.isActive)
    .map((c) => ({ ...c, subcategories: c.subcategories.filter((s) => s.isActive) }))
    .filter((c) => c.subcategories.length > 0);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState('');
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [isSafetyHazard, setIsSafetyHazard] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);
  const [formErrors, setFormErrors] = useState<CreateTicketFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (prefill && !hasAppliedPrefill.current) {
      hasAppliedPrefill.current = true;
      setTitle(prefill.title || '');
      setDescription(prefill.description || '');
      setIsSafetyHazard(Boolean(prefill.isSafetyHazard));
      if (prefill.customFields) setCustomFields(prefill.customFields);
    }
  }, [prefill]);

  useEffect(() => {
    if (activeCategories.length > 0) {
      const prefillCat = prefill?.categoryId ? activeCategories.find((c) => c.id === prefill.categoryId) : undefined;
      const targetCat = prefillCat || activeCategories.find((c) => String(c.id) === selectedCategoryId) || activeCategories[0];
      if (targetCat) {
        setSelectedCategoryId(String(targetCat.id));
        const prefillSubValid = prefill?.subCategoryId && targetCat.subcategories.some((s) => s.id === prefill.subCategoryId);
        const currentSubValid = targetCat.subcategories.some((s) => String(s.id) === selectedSubCategoryId);
        const firstSub = targetCat.subcategories[0];
        if (prefillSubValid) setSelectedSubCategoryId(String(prefill!.subCategoryId));
        else if (!currentSubValid && firstSub) setSelectedSubCategoryId(String(firstSub.id));
      }
    } else {
      setSelectedCategoryId('');
      setSelectedSubCategoryId('');
    }
  }, [catalogTree]);

  const selectedCategory = activeCategories.find((c) => String(c.id) === selectedCategoryId);
  const activeSubcategories = selectedCategory?.subcategories || [];
  const selectedSubCategory = activeSubcategories.find((s) => String(s.id) === selectedSubCategoryId);

  const handleCategoryChange = (newCatId: string) => {
    setSelectedCategoryId(newCatId);
    setCustomFields({});
    setFormErrors((prev) => ({ ...prev, category: undefined, subcategory: undefined, customFields: undefined }));
    const newCat = activeCategories.find((c) => String(c.id) === newCatId);
    setSelectedSubCategoryId(newCat?.subcategories[0] ? String(newCat.subcategories[0].id) : '');
  };

  const validateForm = (): boolean => {
    const errors: CreateTicketFormErrors = {};
    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    if (!trimmedTitle) errors.title = 'Ticket subject is required.';
    else if (trimmedTitle.length > 200) errors.title = 'Ticket subject cannot exceed 200 characters.';

    if (!trimmedDesc) errors.description = 'Detailed description is required.';
    else if (trimmedDesc.length > 10000) errors.description = 'Detailed description cannot exceed 10,000 characters.';

    const catIdNum = parseInt(selectedCategoryId, 10);
    if (isNaN(catIdNum) || catIdNum <= 0) errors.category = 'Please select a valid service category.';

    const subIdNum = parseInt(selectedSubCategoryId, 10);
    if (isNaN(subIdNum) || subIdNum <= 0) errors.subcategory = 'Please select a valid subcategory.';
    else if (selectedCategory && !selectedCategory.subcategories.some((s) => s.id === subIdNum))
      errors.subcategory = 'The selected subcategory does not belong to the category.';

    const customFieldErrors: Record<string, string> = {};
    for (const field of selectedCategory?.fieldSchema || []) {
      if (field.required && !(customFields[field.key] || '').trim()) {
        customFieldErrors[field.key] = `${field.label} is required.`;
      }
    }
    if (Object.keys(customFieldErrors).length > 0) errors.customFields = customFieldErrors;

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (!validateForm()) return;

    try {
      const payloadCustomFields: Record<string, string> = {};
      for (const field of selectedCategory?.fieldSchema || []) {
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

  return {
    prefill,
    catalog: { activeCategories, isLoading, isError, error, refetch },
    selectedCategory,
    activeSubcategories,
    selectedSubCategory,
    state: {
      title, description, selectedCategoryId, selectedSubCategoryId,
      customFields, isSafetyHazard, selectedFiles, isUploadingFiles,
      formErrors, serverError, isSubmitting: createTicketMutation.isPending,
    },
    actions: {
      setTitle, setDescription, setSelectedSubCategoryId, setCustomFields,
      setIsSafetyHazard, setSelectedFiles, setFormErrors, setServerError,
      handleCategoryChange, handleSubmit, navigate,
    },
  };
}
