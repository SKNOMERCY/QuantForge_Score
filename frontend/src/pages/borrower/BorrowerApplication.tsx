import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Button } from "../../components/ui/button";
import { Card, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { useToast } from "../../components/ui/toast";
import { api, getApiMessage } from "../../lib/api";

const initialForm = {
  name: "Asha Patil",
  age: "34",
  gender: "Female",
  occupation: "Micro Entrepreneur",
  business_type: "Kirana Store",
  business_age: "6",
  monthly_revenue: "78000",
  income: "52000",
  expenses: "31000",
  savings: "9000",
  upi_transactions: "124",
  state: "Maharashtra",
  district: "Pune",
  pincode: "411001",
  desired_loan_amount: "180000"
};

type FormField = keyof typeof initialForm;

export function BorrowerApplication() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);

  function update(name: FormField, value: string) {
    setForm((current) => ({
      ...current,
      [name]: value
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);

    try {
      const { data } = await api.post("/borrower/applications", form);

      toast("Assessment generated", "success");

      const assessmentId = data?.assessment?.id;

      if (!assessmentId) {
        toast("Assessment created but missing id", "error");
      } else {
        navigate(`/borrower/results/${String(assessmentId)}`, {
          state: data
        });
      }
    } catch (error) {
      toast(getApiMessage(error), "error");
    } finally {
      setLoading(false);
    }
  }

  const groups: {
    title: string;
    fields: [FormField, string][];
  }[] = [
    {
      title: "Personal Information",
      fields: [
        ["name", "Name"],
        ["age", "Age"],
        ["gender", "Gender"]
      ]
    },
    {
      title: "Business Information",
      fields: [
        ["occupation", "Occupation"],
        ["business_type", "Business Type"],
        ["business_age", "Business Age"],
        ["monthly_revenue", "Monthly Revenue"]
      ]
    },
    {
      title: "Financial Information",
      fields: [
        ["income", "Monthly Income"],
        ["expenses", "Monthly Expenses"],
        ["savings", "Savings Amount"],
        ["upi_transactions", "UPI Transactions Per Month"],
        ["desired_loan_amount", "Desired Loan Amount"]
      ]
    },
    {
      title: "Regional Information",
      fields: [
        ["state", "State"],
        ["district", "District"],
        ["pincode", "Pincode"]
      ]
    }
  ];

  return (
    <form className="grid gap-5" onSubmit={submit}>
      {groups.map((group) => (
        <Card key={group.title}>
          <CardTitle>{group.title}</CardTitle>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {group.fields.map(([name, label]) => (
              <div key={name} className="grid gap-2">
                <Label>{label}</Label>

                <Input
                  value={form[name]}
                  onChange={(event) =>
                    update(name, event.target.value)
                  }
                  required
                />
              </div>
            ))}
          </div>
        </Card>
      ))}

      <Button size="lg" disabled={loading}>
        {loading ? "Scoring..." : "Submit for AI Assessment"}
      </Button>
    </form>
  );
}