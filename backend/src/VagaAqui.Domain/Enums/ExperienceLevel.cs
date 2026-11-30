namespace VagaAqui.Domain.Enums;

/// <summary>
/// Nível da vaga. Reúne as duas nomenclaturas usadas no mercado: por tempo de experiência
/// (júnior, pleno, sênior), comum em áreas como tecnologia, e por cargo (auxiliar, assistente,
/// técnico, analista...), usada pela maioria das profissões. Gravado como texto (até 20 caracteres).
/// </summary>
public enum ExperienceLevel
{
    // Por experiência
    /// <summary>Sem experiência.</summary>
    NoExperience = 1,
    /// <summary>Estágio.</summary>
    Internship = 2,
    /// <summary>Júnior.</summary>
    Junior = 3,
    /// <summary>Pleno.</summary>
    MidLevel = 4,
    /// <summary>Sênior.</summary>
    Senior = 5,
    /// <summary>Especialista.</summary>
    Specialist = 6,

    // Por cargo
    /// <summary>Auxiliar.</summary>
    Auxiliary = 7,
    /// <summary>Assistente.</summary>
    Assistant = 8,
    /// <summary>Técnico.</summary>
    Technician = 9,
    /// <summary>Analista.</summary>
    Analyst = 10,
    /// <summary>Supervisor.</summary>
    Supervisor = 11,
    /// <summary>Coordenador.</summary>
    Coordinator = 12,
    /// <summary>Gerente.</summary>
    Manager = 13,
}
