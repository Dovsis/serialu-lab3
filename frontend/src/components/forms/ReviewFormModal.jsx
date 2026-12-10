import { useState } from "react";
import { MessageSquarePlus, Send } from "lucide-react";
import Modal from "../Modal.jsx";
import FormField from "../FormField.jsx";
import { StarRatingInput } from "../Stars.jsx";
import { api } from "../../api/client.js";
import { useToast } from "../../context/ToastContext.jsx";

/**
 * Apžvalgos rašymas / redagavimas. Autorius NEsiunčiamas - serveris jį ima iš žetono.
 * Įvesties tipai: radio (žvaigždutės), textarea.
 */
/**
 * Forma sukuriama IŠ NAUJO kiekvieną kartą atidarius langą: pradinės reikšmės
 * nustatomos vieną kartą (useState), todėl fone atsinaujinę duomenys
 * nebeištrina to, ką naudotojas jau įvedė.
 */
export default function ReviewFormModal(props) {
  if (!props.open) return null;
  return <ReviewForm {...props} />;
}

function ReviewForm({ open, seriesId, episodeId, review, onClose, onSaved }) {
  const editing = !!review;
  const toast = useToast();
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [content, setContent] = useState(review?.content ?? "");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  function validate() {
    const e = {};
    if (!rating) e.rating = "Pasirinkite įvertinimą.";
    if (content.trim().length < 10) e.content = "Apžvalga turi būti bent 10 simbolių.";
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const base = `/api/series/${seriesId ?? review.series_id}/episodes/${episodeId ?? review.episode_id}/reviews`;
    const body = { rating, content: content.trim() };
    try {
      const saved = editing ? await api.put(`${base}/${review.id}`, body) : await api.post(base, body);
      toast.success(editing ? "Apžvalga atnaujinta" : "Apžvalga paskelbta", "Ačiū už įvertinimą!");
      onSaved(saved);
    } catch (err) {
      setErrors(err.fieldErrors || {});
      toast.error("Nepavyko išsaugoti", err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title={editing ? "Redaguoti apžvalgą" : "Rašyti apžvalgą"} icon={MessageSquarePlus} onClose={onClose}>
      <form className="form" onSubmit={onSubmit} noValidate>
        <StarRatingInput value={rating} onChange={(v) => { setRating(v); setErrors((e) => ({ ...e, rating: undefined })); }} error={errors.rating} />
        <FormField label="Apžvalga" required hint={`${content.length} / 5000`} error={errors.content}>
          {(id, aria) => (
            <textarea id={id} className="textarea" rows={6} maxLength={5000} placeholder="Kuo šis epizodas įsiminė?"
              value={content} onChange={(e) => { setContent(e.target.value); setErrors((er) => ({ ...er, content: undefined })); }} {...aria} />
          )}
        </FormField>
        <div className="modal__footer">
          <button type="button" className="btn btn--secondary" onClick={onClose}>Atšaukti</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? <span className="spinner" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
            {editing ? "Išsaugoti" : "Paskelbti"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
