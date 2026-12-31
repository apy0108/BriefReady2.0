import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  const { runSequentialWorkflow, clearClassificationResult, workflowState } =
    useClassificationSession();

  const [projectName, setProjectNameState] = useState('');
  const [projectDomain, setProjectDomainState] = useState('');
  const [description, setDescriptionState] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [errors, setErrors] = useState({});

  const [analysisStatus, setAnalysisStatus] = useState('idle'); // idle | loading | error
  const [analysisError, setAnalysisError] = useState(null);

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

  const handleAnalyseProject = useCallback(() => {
    if (analysisStatus === 'loading' || workflowState.running) {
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

    setAnalysisStatus('idle');
    setAnalysisError(null);

    // Start the sequential workflow inside ClassificationProvider so route navigation
    // to the unified workspace never aborts or duplicates the classification call.
    runSequentialWorkflow({
      projectName,
      projectDescription: description,
      startFrom: 'classification',
      force: true,
      resetPrevious: true,
    });

    navigate('/workspace/classification');
  }, [
    analysisStatus,
    description,
    navigate,
    pdfFile,
    projectName,
    runSequentialWorkflow,
    workflowState.running,
  ]);

  const handleResetAll = useCallback(() => {
    clearClassificationResult();
    setProjectNameState('');
    setProjectDomainState('');
    setDescriptionState('');
    setPdfFile(null);
    setErrors({});
    setAnalysisStatus('idle');
    setAnalysisError(null);
  }, [clearClassificationResult]);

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
