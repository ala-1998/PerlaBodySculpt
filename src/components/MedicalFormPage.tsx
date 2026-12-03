import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, Eraser, ShieldCheck } from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import '../medical-form.css';

type Answers = Record<string, string>;

const steps = [
  'Informations personnelles',
  'Intervention souhaitée',
  'Antécédents médicaux',
  'Antécédents chirurgicaux',
  'Traitements et médicaments',
  'Habitudes de vie',
  'Situation gynécologique',
  'Informations complémentaires',
  'Confirmation',
];

const conditionOptions = [
  'Diabète',
  'Hypertension artérielle',
  'Maladie cardiaque',
  'Maladie respiratoire / asthme',
  'Maladie thyroïdienne',
  'Maladie rénale ou hépatique',
  'Autre',
];

const pdfSections: Array<{ title: string; fields: Array<[string, string]> }> = [
  {
    title: '1. Informations personnelles',
    fields: [
      ['fullName', 'Nom et prénom'],
      ['birthDate', 'Date de naissance'],
      ['age', 'Âge'],
      ['country', 'Pays de résidence'],
      ['whatsapp', 'Numéro WhatsApp'],
      ['height', 'Taille (cm)'],
      ['weight', 'Poids actuel (kg)'],
      ['stableWeight', 'Poids stable'],
      ['hasChildren', 'Avez-vous des enfants ?'],
      ['childrenCount', 'Nombre d’enfants'],
    ],
  },
  {
    title: '2. Intervention souhaitée',
    fields: [
      ['procedure', 'Intervention souhaitée'],
      ['hadProcedure', 'Avez-vous déjà subi cette intervention ?'],
      ['desiredDate', 'Date souhaitée'],
      ['consultedSurgeon', 'Avez-vous déjà consulté un chirurgien ?'],
    ],
  },
  {
    title: '3. Antécédents médicaux',
    fields: [
      ['medicalConditions', 'Maladies / antécédents'],
      ['anemia', 'Anémie / manque de fer'],
      ['clotting', 'Coagulation / phlébite / thrombose / embolie pulmonaire'],
      ['medicalComplications', 'Complications médicales importantes'],
      ['allergies', 'Allergies médicamenteuses ou autres'],
      ['medicalDetails', 'Précisions sur les maladies, allergies et traitements'],
    ],
  },
  {
    title: '4. Antécédents chirurgicaux et anesthésiques',
    fields: [
      ['previousOperations', 'Interventions antérieures et dates'],
      ['generalAnesthesia', 'Anesthésie générale'],
      ['anesthesiaComplications', 'Complication liée à une anesthésie'],
      ['healingProblems', 'Problèmes de cicatrisation'],
      ['transfusion', 'Transfusion sanguine'],
    ],
  },
  {
    title: '5. Traitements et médicaments',
    fields: [
      ['currentMedication', 'Médicaments actuels'],
      ['anticoagulants', 'Anticoagulants'],
      ['hormonalContraceptives', 'Contraceptifs hormonaux'],
      ['supplements', 'Vitamines / compléments / produits naturels'],
      ['recentTreatment', 'Traitement médical récent'],
      ['treatmentDetails', 'Noms, doses et durée des traitements'],
    ],
  },
  {
    title: '6. Habitudes de vie',
    fields: [
      ['smoking', 'Fumez-vous ?'],
      ['cigarettesPerDay', 'Nombre de cigarettes par jour'],
      ['vaping', 'Cigarette électronique / nicotine'],
      ['alcohol', 'Consommation d’alcool'],
      ['physicalActivity', 'Activité physique régulière'],
    ],
  },
  {
    title: '7. Situation gynécologique',
    fields: [
      ['pregnancy', 'Enceinte ou possibilité de grossesse'],
      ['breastfeeding', 'Allaitez-vous ?'],
      ['lastPeriod', 'Date des dernières règles'],
      ['pregnancyPlan', 'Projet de grossesse prochainement'],
    ],
  },
  {
    title: '8. Informations complémentaires',
    fields: [
      ['weightChange', 'Perte / prise de poids importante récente'],
      ['bariatricSurgery', 'Chirurgie bariatrique'],
      ['familyClotting', 'Antécédents familiaux de thrombose / coagulation'],
      ['additionalInformation', 'Autres informations pour le chirurgien ou l’anesthésiste'],
    ],
  },
];

const certification =
  "Je certifie que les informations communiquées sont exactes et complètes, à ma connaissance. J'autorise Perla Body Sculpt à transmettre ces renseignements à l'équipe médicale concernée pour l'étude de mon dossier et la préparation de ma prise en charge.";

const disclaimer =
  "Ce questionnaire permet un premier recueil d'informations et ne remplace pas une consultation médicale. L'autorisation de l'intervention relève exclusivement du chirurgien et de l'anesthésiste après examen clinique et réalisation des examens nécessaires.";

function Field({
  label,
  name,
  type = 'text',
  value,
  onChange,
  required = false,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="medical-field">
      <span>{label}{required && <span className="medical-required"> *</span>}</span>
      <input
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
      />
    </label>
  );
}

function TextAreaField({
  label,
  name,
  value,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
}) {
  return (
    <label className="medical-field medical-field-wide">
      <span>{label}</span>
      <textarea name={name} value={value} onChange={onChange} rows={4} />
    </label>
  );
}

function YesNo({
  label,
  name,
  value,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (name: string, value: string) => void;
}) {
  return (
    <fieldset className="medical-choice">
      <legend>{label}</legend>
      <div className="medical-choice-options">
        {['Oui', 'Non'].map((option) => (
          <label className={`medical-choice-option ${value === option ? 'is-selected' : ''}`} key={option}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(name, option)}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ToggleList({
  options,
  selected,
  onToggle,
}: {
  options: string[];
  selected: string[];
  onToggle: (option: string) => void;
}) {
  return (
    <div className="medical-checkbox-grid">
      {options.map((option) => (
        <label className={`medical-check-option ${selected.includes(option) ? 'is-selected' : ''}`} key={option}>
          <input
            type="checkbox"
            checked={selected.includes(option)}
            onChange={() => onToggle(option)}
          />
          <span className="medical-checkmark"><Check size={14} /></span>
          <span>{option}</span>
        </label>
      ))}
    </div>
  );
}

async function createQuestionnairePdf(
  answers: Answers,
  conditions: string[],
  signatureData: string,
) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageSize: [number, number] = [595.28, 841.89];
  const margin = 48;
  let page = pdf.addPage(pageSize);
  let cursor = 0;

  const addPage = () => {
    page = pdf.addPage(pageSize);
    cursor = 48;
  };

  const safeText = (text: string) =>
    text
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-')
      .replace(/[^\u0000-\u00FF€]/g, '?');

  const drawWrapped = (text: string, size: number, font = regular, color = rgb(0.24, 0.18, 0.13)) => {
    const words = safeText(text).split(/\s+/);
    let line = '';
    const lines: string[] = [];
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) > pageSize[0] - margin * 2 && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    const lineHeight = size * 1.45;
    if (cursor + lines.length * lineHeight > pageSize[1] - margin) addPage();
    for (const item of lines) {
      page.drawText(item, {
        x: margin,
        y: pageSize[1] - cursor - size,
        size,
        font,
        color,
      });
      cursor += lineHeight;
    }
  };

  cursor = 44;
  drawWrapped('PERLA BODY SCULPT', 11, bold, rgb(0.62, 0.48, 0.34));
  cursor += 8;
  drawWrapped('Fiche médicale préopératoire', 23, bold);
  drawWrapped('Questionnaire confidentiel - à compléter par la patiente', 10, regular, rgb(0.45, 0.4, 0.35));
  cursor += 15;

  for (const section of pdfSections) {
    cursor += 7;
    drawWrapped(section.title, 13, bold, rgb(0.62, 0.48, 0.34));
    for (const [key, label] of section.fields) {
      const value = key === 'medicalConditions'
        ? conditions.join(', ')
        : key === 'childrenCount' && answers.hasChildren !== 'Oui'
          ? ''
          : key === 'cigarettesPerDay' && answers.smoking !== 'Oui'
            ? ''
            : answers[key];
      drawWrapped(`${label} : ${value?.trim() || 'Non renseigné'}`, 10);
    }
  }

  cursor += 7;
  drawWrapped('9. Confirmation', 13, bold, rgb(0.62, 0.48, 0.34));
  drawWrapped(certification, 10);
  drawWrapped(`Date : ${answers.confirmationDate || 'Non renseignée'}`, 10);
  drawWrapped(`Nom et prénom : ${answers.confirmationName || answers.fullName || 'Non renseigné'}`, 10);
  if (cursor + 130 > pageSize[1] - margin) addPage();
  drawWrapped('Signature de la patiente :', 10, bold);
  const signature = await pdf.embedPng(signatureData);
  page.drawImage(signature, {
    x: margin,
    y: pageSize[1] - cursor - 92,
    width: 210,
    height: 84,
  });
  cursor += 102;
  cursor += 8;
  drawWrapped(disclaimer, 9, regular, rgb(0.42, 0.36, 0.29));

  return pdf.save();
}

export function MedicalFormPage() {
  const [step, setStep] = useState(0);
  const dateToday = new Date();
  const todayLocal = `${dateToday.getFullYear()}-${String(dateToday.getMonth() + 1).padStart(2, '0')}-${String(dateToday.getDate()).padStart(2, '0')}`;
  const [answers, setAnswers] = useState<Answers>(() => ({
    confirmationDate: todayLocal,
  }));
  const [conditions, setConditions] = useState<string[]>([]);
  const [signatureDrawn, setSignatureDrawn] = useState(false);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    document.title = 'Fiche médicale préopératoire | Perla Body Sculpt';
    document.documentElement.lang = 'fr';
    document.documentElement.dir = 'ltr';
    return () => {
      document.title = 'Perla Body Sculpt';
    };
  }, []);

  const updateAnswer = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setAnswers((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const updateChoice = (name: string, value: string) => {
    setAnswers((current) => ({ ...current, [name]: value }));
  };

  const toggleCondition = (condition: string) => {
    setConditions((current) =>
      current.includes(condition)
        ? current.filter((item) => item !== condition)
        : [...current, condition],
    );
  };

  const getCanvasPoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
      y: (event.clientY - bounds.top) * (canvas.height / bounds.height),
    };
  };

  const startDrawing = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    canvas.setPointerCapture(event.pointerId);
    const context = canvas.getContext('2d');
    if (!context) return;
    const point = getCanvasPoint(event);
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#3D2E22';
    drawingRef.current = true;
  };

  const draw = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const context = event.currentTarget.getContext('2d');
    if (!context) return;
    const point = getCanvasPoint(event);
    context.lineTo(point.x, point.y);
    context.stroke();
    setSignatureDrawn(true);
  };

  const stopDrawing = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureDrawn(false);
  };

  const handleSubmit = async () => {
    const canvas = canvasRef.current;
    const confirmationName = answers.confirmationName || answers.fullName;
    if (!answers.fullName?.trim() || !answers.birthDate) {
      setStep(0);
      setNotice('Veuillez compléter votre nom et votre date de naissance dans la première étape.');
      return;
    }
    if (!canvas || !consent || !signatureDrawn || !confirmationName || !answers.confirmationDate) return;
    setSubmitting(true);
    setNotice('');
    try {
      const pdfBytes = await createQuestionnairePdf(answers, conditions, canvas.toDataURL('image/png'));
      const blob = new Blob([new Uint8Array(pdfBytes).buffer], { type: 'application/pdf' });
      const safeName = (answers.fullName || 'patiente')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9-]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase();
      const filename = `fiche-medicale-${safeName || 'patiente'}.pdf`;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      }
      const pdfBase64 = btoa(binary);
      let emailSent = false;
      let deliveryNotConfigured = false;

      try {
        const response = await fetch('/api/send-pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pdfBase64,
            name: answers.fullName,
            phone: answers.whatsapp || '',
            procedure: answers.procedure || '',
          }),
        });
        emailSent = response.ok;
        deliveryNotConfigured = response.status === 503;
      } catch {
        emailSent = false;
      }

      if (emailSent) {
        setNotice('Votre fiche a bien été envoyée par e-mail à la clinique.');
        return;
      }

      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setNotice(
        deliveryNotConfigured
          ? "L'envoi par e-mail n'est pas encore configuré. Votre PDF a été téléchargé en secours ; transmettez-le à la clinique par un canal sécurisé."
          : "L'envoi par e-mail a échoué. Votre PDF a été téléchargé en secours ; transmettez-le à la clinique par un canal sécurisé.",
      );
    } catch (error) {
      console.error('Medical form submission failed', error);
      setNotice("La fiche n'a pas pu être préparée. Veuillez réessayer ou contacter la clinique.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (step === 0 && (!answers.fullName?.trim() || !answers.birthDate)) {
      setNotice('Veuillez renseigner votre nom et votre date de naissance pour continuer.');
      return;
    }
    setNotice('');
    setStep((current) => Math.min(steps.length - 1, current + 1));
  };

  return (
    <main className="medical-page">
      <header className="medical-header">
        <a className="medical-back" href="/" aria-label="Retour au site Perla Body Sculpt">
          <ArrowLeft size={17} />
          <span>Retour au site</span>
        </a>
        <a className="medical-brand" href="/" aria-label="Perla Body Sculpt - accueil">
          <img src="/perla-logo-full.png" alt="Perla Body Sculpt" />
        </a>
        <span className="medical-confidential"><ShieldCheck size={16} /> Questionnaire confidentiel</span>
      </header>

      <section className="medical-intro">
        <p className="medical-eyebrow">Votre parcours, en toute sérénité</p>
        <h1>Fiche médicale <em>préopératoire</em></h1>
        <p>Ces informations aideront notre équipe médicale à préparer votre prise en charge.</p>
      </section>

      <section className="medical-card" aria-label="Questionnaire préopératoire">
        <div className="medical-progress">
          <div className="medical-progress-copy">
            <span>Étape {step + 1} sur {steps.length}</span>
            <span>{Math.round(((step + 1) / steps.length) * 100)} %</span>
          </div>
          <div className="medical-progress-track">
            <span style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
          </div>
          <nav className="medical-step-nav" aria-label="Étapes du formulaire">
            {steps.map((title, index) => (
              <button
                type="button"
                key={title}
                className={index === step ? 'is-current' : index < step ? 'is-complete' : ''}
                onClick={() => setStep(index)}
                aria-label={`Étape ${index + 1} : ${title}`}
                aria-current={index === step ? 'step' : undefined}
              >
                {index < step ? <Check size={14} /> : index + 1}
              </button>
            ))}
          </nav>
          <h2>{steps[step]}</h2>
        </div>

        <div className="medical-form-content">
          {step === 0 && (
            <div className="medical-fields-grid">
              <Field label="Nom et prénom" name="fullName" value={answers.fullName || ''} onChange={updateAnswer} required />
              <Field label="Date de naissance" name="birthDate" type="date" value={answers.birthDate || ''} onChange={updateAnswer} required />
              <Field label="Âge" name="age" type="number" value={answers.age || ''} onChange={updateAnswer} />
              <Field label="Pays de résidence" name="country" value={answers.country || ''} onChange={updateAnswer} />
              <Field label="Numéro WhatsApp" name="whatsapp" type="tel" value={answers.whatsapp || ''} onChange={updateAnswer} />
              <Field label="Taille (cm)" name="height" type="number" value={answers.height || ''} onChange={updateAnswer} />
              <Field label="Poids actuel (kg)" name="weight" type="number" value={answers.weight || ''} onChange={updateAnswer} />
              <YesNo label="Votre poids est-il stable ?" name="stableWeight" value={answers.stableWeight || ''} onChange={updateChoice} />
              <YesNo label="Avez-vous des enfants ?" name="hasChildren" value={answers.hasChildren || ''} onChange={updateChoice} />
              {answers.hasChildren === 'Oui' && (
                <Field label="Si oui, combien ?" name="childrenCount" type="number" value={answers.childrenCount || ''} onChange={updateAnswer} />
              )}
            </div>
          )}

          {step === 1 && (
            <div className="medical-fields-grid">
              <Field label="Intervention souhaitée" name="procedure" value={answers.procedure || ''} onChange={updateAnswer} />
              <YesNo label="Avez-vous déjà subi cette intervention ?" name="hadProcedure" value={answers.hadProcedure || ''} onChange={updateChoice} />
              <Field label="Date souhaitée" name="desiredDate" type="date" value={answers.desiredDate || ''} onChange={updateAnswer} />
              <YesNo label="Avez-vous déjà consulté un chirurgien ?" name="consultedSurgeon" value={answers.consultedSurgeon || ''} onChange={updateChoice} />
            </div>
          )}

          {step === 2 && (
            <div className="medical-fields-grid">
              <fieldset className="medical-field medical-field-wide">
                <legend>Antécédents médicaux (cochez les éléments concernés)</legend>
                <ToggleList options={conditionOptions} selected={conditions} onToggle={toggleCondition} />
              </fieldset>
              <YesNo label="Anémie / manque de fer ?" name="anemia" value={answers.anemia || ''} onChange={updateChoice} />
              <YesNo label="Coagulation, phlébite, thrombose ou embolie pulmonaire ?" name="clotting" value={answers.clotting || ''} onChange={updateChoice} />
              <YesNo label="Complications médicales importantes ?" name="medicalComplications" value={answers.medicalComplications || ''} onChange={updateChoice} />
              <YesNo label="Allergies médicamenteuses ou autres ?" name="allergies" value={answers.allergies || ''} onChange={updateChoice} />
              <TextAreaField label="Si oui, précisez les maladies, allergies et traitements" name="medicalDetails" value={answers.medicalDetails || ''} onChange={updateAnswer} />
            </div>
          )}

          {step === 3 && (
            <div className="medical-fields-grid">
              <TextAreaField label="Interventions antérieures et dates" name="previousOperations" value={answers.previousOperations || ''} onChange={updateAnswer} />
              <YesNo label="Avez-vous déjà eu une anesthésie générale ?" name="generalAnesthesia" value={answers.generalAnesthesia || ''} onChange={updateChoice} />
              <YesNo label="Complication liée à une anesthésie ?" name="anesthesiaComplications" value={answers.anesthesiaComplications || ''} onChange={updateChoice} />
              <YesNo label="Problèmes de cicatrisation ?" name="healingProblems" value={answers.healingProblems || ''} onChange={updateChoice} />
              <YesNo label="Transfusion sanguine ?" name="transfusion" value={answers.transfusion || ''} onChange={updateChoice} />
            </div>
          )}

          {step === 4 && (
            <div className="medical-fields-grid">
              <YesNo label="Prenez-vous actuellement des médicaments ?" name="currentMedication" value={answers.currentMedication || ''} onChange={updateChoice} />
              <YesNo label="Prenez-vous des anticoagulants ?" name="anticoagulants" value={answers.anticoagulants || ''} onChange={updateChoice} />
              <YesNo label="Utilisez-vous des contraceptifs hormonaux ?" name="hormonalContraceptives" value={answers.hormonalContraceptives || ''} onChange={updateChoice} />
              <YesNo label="Prenez-vous des vitamines, compléments ou produits naturels ?" name="supplements" value={answers.supplements || ''} onChange={updateChoice} />
              <YesNo label="Avez-vous eu un traitement médical récent ?" name="recentTreatment" value={answers.recentTreatment || ''} onChange={updateChoice} />
              <TextAreaField label="Précisez les noms, doses et durée des traitements" name="treatmentDetails" value={answers.treatmentDetails || ''} onChange={updateAnswer} />
            </div>
          )}

          {step === 5 && (
            <div className="medical-fields-grid">
              <YesNo label="Fumez-vous ?" name="smoking" value={answers.smoking || ''} onChange={updateChoice} />
              {answers.smoking === 'Oui' && (
                <Field label="Nombre de cigarettes par jour" name="cigarettesPerDay" type="number" value={answers.cigarettesPerDay || ''} onChange={updateAnswer} />
              )}
              <YesNo label="Cigarette électronique / nicotine ?" name="vaping" value={answers.vaping || ''} onChange={updateChoice} />
              <YesNo label="Consommez-vous de l’alcool ?" name="alcohol" value={answers.alcohol || ''} onChange={updateChoice} />
              <YesNo label="Pratiquez-vous une activité physique régulière ?" name="physicalActivity" value={answers.physicalActivity || ''} onChange={updateChoice} />
            </div>
          )}

          {step === 6 && (
            <div className="medical-fields-grid">
              <YesNo label="Êtes-vous enceinte ou existe-t-il une possibilité de grossesse ?" name="pregnancy" value={answers.pregnancy || ''} onChange={updateChoice} />
              <YesNo label="Allaitez-vous ?" name="breastfeeding" value={answers.breastfeeding || ''} onChange={updateChoice} />
              <Field label="Date des dernières règles" name="lastPeriod" type="date" value={answers.lastPeriod || ''} onChange={updateAnswer} />
              <YesNo label="Projet de grossesse prochainement ?" name="pregnancyPlan" value={answers.pregnancyPlan || ''} onChange={updateChoice} />
            </div>
          )}

          {step === 7 && (
            <div className="medical-fields-grid">
              <YesNo label="Perte ou prise de poids importante récente ?" name="weightChange" value={answers.weightChange || ''} onChange={updateChoice} />
              <YesNo label="Avez-vous eu une chirurgie bariatrique ?" name="bariatricSurgery" value={answers.bariatricSurgery || ''} onChange={updateChoice} />
              <YesNo label="Antécédents familiaux de thrombose ou de troubles de la coagulation ?" name="familyClotting" value={answers.familyClotting || ''} onChange={updateChoice} />
              <TextAreaField label="Autres informations à communiquer au chirurgien ou à l’anesthésiste" name="additionalInformation" value={answers.additionalInformation || ''} onChange={updateAnswer} />
            </div>
          )}

          {step === 8 && (
            <div className="medical-confirmation">
              <div className="medical-certification">
                <span className="medical-certification-label">Certification et autorisation</span>
                <p>{certification}</p>
                <label className="medical-consent">
                  <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
                  <span>Je confirme et j’autorise la transmission des informations à l’équipe médicale.</span>
                </label>
              </div>
              <div className="medical-fields-grid">
                <Field label="Date" name="confirmationDate" type="date" value={answers.confirmationDate || ''} onChange={updateAnswer} required />
                <Field label="Nom et prénom" name="confirmationName" value={answers.confirmationName ?? answers.fullName ?? ''} onChange={updateAnswer} required />
              </div>
              <div className="medical-signature-wrap">
                <div className="medical-signature-heading">
                  <label htmlFor="patient-signature">Signature de la cliente <span className="medical-required">*</span></label>
                  <button type="button" className="medical-clear-signature" onClick={clearSignature}>
                    <Eraser size={15} /> Effacer
                  </button>
                </div>
                <canvas
                  id="patient-signature"
                  ref={canvasRef}
                  className="medical-signature-canvas"
                  width={720}
                  height={190}
                  aria-label="Zone de signature tactile"
                  onPointerDown={startDrawing}
                  onPointerMove={draw}
                  onPointerUp={stopDrawing}
                  onPointerCancel={stopDrawing}
                  onLostPointerCapture={stopDrawing}
                />
                <span className="medical-hint">Signez avec votre doigt ou votre souris dans le cadre.</span>
              </div>
              <p className="medical-disclaimer">{disclaimer}</p>
            </div>
          )}
        </div>

        <footer className="medical-form-footer">
          <button
            type="button"
            className="medical-button medical-button-secondary"
            onClick={() => setStep((current) => Math.max(0, current - 1))}
            disabled={step === 0 || submitting}
          >
            <ArrowLeft size={17} /> Précédent
          </button>
          {step < steps.length - 1 ? (
            <button type="button" className="medical-button medical-button-primary" onClick={handleNext}>
              Continuer <ArrowRight size={17} />
            </button>
          ) : (
            <button
              type="button"
              className="medical-button medical-button-primary"
              onClick={handleSubmit}
              disabled={!consent || !signatureDrawn || !answers.confirmationDate || !(answers.confirmationName || answers.fullName) || submitting}
            >
              {submitting ? 'Envoi en cours…' : 'Envoyer la fiche par e-mail'} <ArrowRight size={17} />
            </button>
          )}
        </footer>
        {notice && <p className="medical-notice" role="status">{notice}</p>}
      </section>
      <p className="medical-bottom-note">Vos réponses sont destinées à l’équipe médicale concernée pour l’étude de votre dossier.</p>
    </main>
  );
}
