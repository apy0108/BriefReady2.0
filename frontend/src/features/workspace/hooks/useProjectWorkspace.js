import { useCallback, useState } from 'react';
import {
  validatePdfFile,
  validateProjectDescription,
  validateProjectDomain,
  validateProjectInput,
  validateProjectName,
} from '../utils/projectInputValidator.js';

export function useProjectWorkspace() {
  const [projectName, setProjectNameState] = useState('');
  const [projectDomain, setProjectDomainState] = useState('');
  const [description, setDescriptionState] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [errors, setErrors] = useState({});

  const setFieldError = useCallback((field, message) => {
    setErrors((prev) => {
      if (!message && !prev[field]) return prev;
      const next = { ...prev };
      if (message) {
        next[field] = message;
      } else {
        delete next[field];
      }
      return next;
    });
  }, []);

  const setProjectName = useCallback(
    (value) => {
      setProjectNameState(value);
      setFieldError('projectName', validateProjectName(value));
    },
    [setFieldError]
  );

  const setProjectDomain = useCallback(
    (value) => {
      setProjectDomainState(value);
      setFieldError('projectDomain', validateProjectDomain(value));
    },
    [setFieldError]
  );

  const setDescription = useCallback(
    (value) => {
      setDescriptionState(value);
      if (value.trim()) {
        setFieldError(
          'description',
          validateProjectDescription(value, { hasPdf: Boolean(pdfFile) })
        );
      } else {
        setFieldError('description', null);
      }
    },
    [pdfFile, setFieldError]
  );

  const handleClearDescription = useCallback(() => {
    setDescriptionState('');
    setFieldError('description', null);
  }, [setFieldError]);

  const handlePdfSelect = useCallback(
    (file) => {
      const pdfError = validatePdfFile(file);
      if (pdfError) {
        setFieldError('pdfFile', pdfError);
        return;
      }
      setPdfFile(file);
      setFieldError('pdfFile', null);
      setFieldError('description', validateProjectDescription(description, { hasPdf: true }));
    },
    [description, setFieldError]
  );

  const handlePdfRemove = useCallback(() => {
    setPdfFile(null);
    setFieldError('pdfFile', null);
  }, [setFieldError]);

  const handleValidateAll = useCallback(() => {
    const result = validateProjectInput({
      projectName,
      projectDomain,
      description,
      pdfFile,
    });
    setErrors(result.errors);
    return result;
  }, [description, pdfFile, projectDomain, projectName]);

  const handleResetAll = useCallback(() => {
    setProjectNameState('');
    setProjectDomainState('');
    setDescriptionState('');
    setPdfFile(null);
    setErrors({});
  }, []);

  const hasContent = Boolean(
    projectName.trim() || projectDomain.trim() || description.trim() || pdfFile
  );

  return {
    projectName,
    projectDomain,
    description,
    pdfFile,
    errors,
    hasContent,
    setProjectName,
    setProjectDomain,
    setDescription,
    handleClearDescription,
    handlePdfSelect,
    handlePdfRemove,
    handleValidateAll,
    handleResetAll,
  };
}
