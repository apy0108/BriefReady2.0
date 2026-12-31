import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { classifyProject, formatAnalysisError } from '../../../services/analysisApiBoundary.js';
import { useClassificationSession } from '../context/ClassificationContext.jsx';
import {
  validatePdfFile,
  validateProjectDescription,
  validateProjectDomain,
  validateProjectInput,
  validateProjectName,
} from '../utils/projectInputValidator.js';

export function useProjectWorkspace() {
  const navigate = useNavigate();
  const { saveClassificationResult, clearClassificationResult } = useClassificationSession();

  const [projectName, setProjectNameState] = useState('');
  const [projectDomain, setProjectDomainState] = useState('');
  const [description, setDescriptionState] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [errors, setErrors] = useState({});

  const [analysisStatus, setAnalysisStatus] = useState('idle'); // idle | loading | error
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
    // Clear any prior result so a failed or new submission never displays stale output.
    clearClassificationResult();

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

      const result = response.data?.classification;
      if (!result) {
        throw { code: 'AI_INVALID_RESPONSE' };
      }

      saveClassificationResult({
        classification: result,
        projectName,
        projectDescription: description,
      });

      setAnalysisStatus('idle');
      setAnalysisError(null);
      navigate('/workspace/classification');
    } catch (error) {
      if (error?.name === 'AbortError') {
        return;
      }
      if (activeControllerRef.current !== controller) {
        return;
      }
      setAnalysisError(formatAnalysisError(error));
      setAnalysisStatus('error');
    } finally {
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
    }
  }, [
    abortActiveRequest,
    analysisStatus,
    clearClassificationResult,
    description,
    navigate,
    pdfFile,
    projectName,
    saveClassificationResult,
  ]);

  const handleResetAll = useCallback(() => {
    abortActiveRequest();
    clearClassificationResult();
    setProjectNameState('');
    setProjectDomainState('');
    setDescriptionState('');
    setPdfFile(null);
    setErrors({});
    setAnalysisStatus('idle');
    setAnalysisError(null);
  }, [abortActiveRequest, clearClassificationResult]);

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
