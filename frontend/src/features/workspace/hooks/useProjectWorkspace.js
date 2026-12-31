import { useCallback, useEffect, useRef, useState } from 'react';
import { classifyProject, formatAnalysisError } from '../../../services/analysisApiBoundary.js';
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

  const [analysisStatus, setAnalysisStatus] = useState('idle'); // idle | loading | success | error
  const [classification, setClassification] = useState(null);
  const [analyzedProjectName, setAnalyzedProjectName] = useState('');
  const [analysisError, setAnalysisError] = useState(null);

  const activeControllerRef = useRef(null);

  const abortActiveRequest = useCallback(() => {
    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
      activeControllerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      abortActiveRequest();
    };
  }, [abortActiveRequest]);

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

  const handleAnalyseProject = useCallback(async () => {
    if (analysisStatus === 'loading') {
      return; // Prevent accidental duplicate submissions.
    }

    const nameError = validateProjectName(projectName);
    const descriptionError = validateProjectDescription(description, { hasPdf: false });
    const nextErrors = {};
    if (nameError) nextErrors.projectName = nameError;
    if (descriptionError) {
      nextErrors.description =
        pdfFile && !description.trim()
          ? 'Enter a project description to analyse now. PDF text extraction arrives in a later phase.'
          : descriptionError;
    }

    setErrors((prev) => ({
      ...(prev.pdfFile ? { pdfFile: prev.pdfFile } : {}),
      ...nextErrors,
    }));

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    abortActiveRequest();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    setAnalysisStatus('loading');
    setAnalysisError(null);

    try {
      const response = await classifyProject({
        projectName,
        projectDescription: description,
        signal: controller.signal,
      });

      if (activeControllerRef.current !== controller) {
        return;
      }

      setClassification(response.data?.classification || null);
      setAnalyzedProjectName(projectName.trim());
      setAnalysisStatus('success');
      setAnalysisError(null);
    } catch (error) {
      if (error?.name === 'AbortError') {
        return;
      }
      if (activeControllerRef.current !== controller) {
        return;
      }
      setClassification(null);
      setAnalysisError(formatAnalysisError(error));
      setAnalysisStatus('error');
    } finally {
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
    }
  }, [abortActiveRequest, analysisStatus, description, pdfFile, projectName]);

  const handleResetAll = useCallback(() => {
    abortActiveRequest();
    setProjectNameState('');
    setProjectDomainState('');
    setDescriptionState('');
    setPdfFile(null);
    setErrors({});
    setAnalysisStatus('idle');
    setClassification(null);
    setAnalyzedProjectName('');
    setAnalysisError(null);
  }, [abortActiveRequest]);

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
    analysisStatus,
    classification,
    analyzedProjectName,
    analysisError,
    setProjectName,
    setProjectDomain,
    setDescription,
    handleClearDescription,
    handlePdfSelect,
    handlePdfRemove,
    handleValidateAll,
    handleAnalyseProject,
    handleResetAll,
  };
}
