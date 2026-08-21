"use client";

import { FormEvent, useEffect, useState } from "react";
import { adminFetch, formatDateTime } from "@/lib/api";
import { ErrorCard, LoadingCard } from "@/components/AsyncState";

type Food = {
  id: string;
  name: string;
  calories_per_100g: number | null;
  protein_per_100g: number | null;
  carbs_per_100g: number | null;
  fat_per_100g: number | null;
  serving_unit: string | null;
  created_at: string;
};

const emptyFood = {
  name: "",
  calories_per_100g: "0",
  protein_per_100g: "0",
  carbs_per_100g: "0",
  fat_per_100g: "0",
  serving_unit: "100g"
};

export default function FoodsPage() {
  const [foods, setFoods] = useState<Food[]>([]);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(emptyFood);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  function load(path = "/api/admin/foods") {
    setLoading(true);
    setError(null);
    adminFetch<{ foods: Food[] }>(path)
      .then((payload) => setFoods(payload.foods))
      .catch((nextError: Error) => setError(nextError.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    load(`/api/admin/foods?${params.toString()}`);
  }

  function edit(food: Food) {
    setEditingId(food.id);
    setForm({
      name: food.name,
      calories_per_100g: String(food.calories_per_100g ?? 0),
      protein_per_100g: String(food.protein_per_100g ?? 0),
      carbs_per_100g: String(food.carbs_per_100g ?? 0),
      fat_per_100g: String(food.fat_per_100g ?? 0),
      serving_unit: food.serving_unit ?? "100g"
    });
  }

  async function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    const body = JSON.stringify({
      ...form,
      calories_per_100g: Number(form.calories_per_100g),
      protein_per_100g: Number(form.protein_per_100g),
      carbs_per_100g: Number(form.carbs_per_100g),
      fat_per_100g: Number(form.fat_per_100g)
    });

    try {
      if (editingId) {
        await adminFetch(`/api/admin/foods/${editingId}`, { method: "PUT", body });
        setNotice("Food updated.");
      } else {
        await adminFetch("/api/admin/foods", { method: "POST", body });
        setNotice("Food created.");
      }
      setForm(emptyFood);
      setEditingId(null);
      load();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>Foods</h1>
          <p>Review and maintain the global food database available to authenticated app users.</p>
        </div>
      </div>

      <div className="grid two-col">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{editingId ? "Edit Food" : "Add Food"}</h2>
          <form className="stack" onSubmit={onSave}>
            <div className="field" style={{ marginTop: 0 }}>
              <label htmlFor="name">Name</label>
              <input className="input" id="name" onChange={(event) => setForm({ ...form, name: event.target.value })} required value={form.name} />
            </div>
            <div className="form-row">
              <input className="input" onChange={(event) => setForm({ ...form, calories_per_100g: event.target.value })} placeholder="Calories" type="number" value={form.calories_per_100g} />
              <input className="input" onChange={(event) => setForm({ ...form, protein_per_100g: event.target.value })} placeholder="Protein" type="number" value={form.protein_per_100g} />
            </div>
            <div className="form-row">
              <input className="input" onChange={(event) => setForm({ ...form, carbs_per_100g: event.target.value })} placeholder="Carbs" type="number" value={form.carbs_per_100g} />
              <input className="input" onChange={(event) => setForm({ ...form, fat_per_100g: event.target.value })} placeholder="Fat" type="number" value={form.fat_per_100g} />
            </div>
            <input className="input" onChange={(event) => setForm({ ...form, serving_unit: event.target.value })} placeholder="Serving unit" value={form.serving_unit} />
            <div className="form-row">
              <button className="button" disabled={saving} type="submit">{saving ? "Saving..." : editingId ? "Update food" : "Create food"}</button>
              {editingId ? (
                <button className="button secondary" onClick={() => { setEditingId(null); setForm(emptyFood); }} type="button">
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
          {notice ? <div className="pill success" style={{ marginTop: 14 }}>{notice}</div> : null}
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Search</h2>
          <form className="form-row" onSubmit={onSearch}>
            <input className="input" onChange={(event) => setQuery(event.target.value)} placeholder="Food name" value={query} />
            <button className="button" type="submit">Search</button>
          </form>
        </div>
      </div>

      {error ? <ErrorCard message={error} /> : null}
      {loading ? <LoadingCard label="Loading foods" /> : null}

      {!loading ? (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Calories</th>
                <th>Protein</th>
                <th>Carbs</th>
                <th>Fat</th>
                <th>Created</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {foods.map((food) => (
                <tr key={food.id}>
                  <td>
                    <strong>{food.name}</strong>
                    <br />
                    <span className="muted">{food.serving_unit ?? "100g"}</span>
                  </td>
                  <td>{food.calories_per_100g ?? 0}</td>
                  <td>{food.protein_per_100g ?? 0}g</td>
                  <td>{food.carbs_per_100g ?? 0}g</td>
                  <td>{food.fat_per_100g ?? 0}g</td>
                  <td>{formatDateTime(food.created_at)}</td>
                  <td><button className="button secondary" onClick={() => edit(food)} type="button">Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!foods.length ? <div className="empty">No foods found.</div> : null}
        </div>
      ) : null}
    </>
  );
}
