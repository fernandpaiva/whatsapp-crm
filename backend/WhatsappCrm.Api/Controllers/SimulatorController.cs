using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WhatsappCrm.Api.Data;
using WhatsappCrm.Api.DTOs;
using WhatsappCrm.Api.Services;

namespace WhatsappCrm.Api.Controllers;

/// <summary>
/// Leitura para o simulador: a conversa do ponto de vista do celular do cliente.
/// (O envio do simulador vai pelo webhook, como faria o WhatsApp.)
/// </summary>
[ApiController]
[Route("api/simulator")]
public class SimulatorController : ControllerBase
{
    private readonly AppDbContext _db;

    public SimulatorController(AppDbContext db) => _db = db;

    [HttpGet("conversation")]
    public async Task<IEnumerable<MessageDto>> Conversation([FromQuery] string phone, CancellationToken ct)
    {
        var digits = MessageService.NormalizePhone(phone ?? "");
        return await _db.Messages
            .AsNoTracking()
            .Where(m => m.Contact.Phone == digits)
            .OrderBy(m => m.CreatedAt).ThenBy(m => m.Id)
            .Select(m => new MessageDto(m.Id, m.ContactId, m.Direction, m.Text, m.CreatedAt))
            .ToListAsync(ct);
    }
}
