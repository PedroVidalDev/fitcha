package com.pedro.fitchaadmin.client.controllers;

import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.pedro.fitchaadmin.client.dtos.ClientDTO;
import com.pedro.fitchaadmin.client.dtos.CreateClientDTO;
import com.pedro.fitchaadmin.client.dtos.UpdateClientDTO;
import com.pedro.fitchaadmin.client.services.ClientService;
import com.pedro.fitchaadmin.client.services.ClientSummaryService;
import com.pedro.fitchaadmin.common.pagination.PageInfo;

@Controller
@RequestMapping("/clients")
public class ClientController {
    private final ClientService service;
    private final ClientSummaryService summaryService;

    public ClientController(ClientService service, ClientSummaryService summaryService) {
        this.service = service;
        this.summaryService = summaryService;
    }

    @GetMapping
    public String getClients(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            Model model
    ) {
        String normalizedQuery = q == null ? "" : q.trim();
        Page<ClientDTO> clientsPage = service.getClients(normalizedQuery, page, size);
        PageInfo pageInfo = PageInfo.from(
                clientsPage,
                "/clients",
                normalizedQuery.isEmpty() ? Map.of() : Map.of("q", normalizedQuery)
        );

        model.addAttribute("clients", clientsPage.getContent());
        model.addAttribute("pageInfo", pageInfo);
        model.addAttribute("query", normalizedQuery);
        return "clients/index";
    }

    @GetMapping("/{id}")
    public String getClientDetail(@PathVariable Long id, Model model) {
        model.addAttribute("summary", summaryService.getClientSummary(id));
        return "clients/detail";
    }

    @GetMapping("/{id}/workouts/{workoutId}")
    public String getClientWorkoutDetail(
            @PathVariable Long id,
            @PathVariable Long workoutId,
            Model model
    ) {
        model.addAttribute("detail", summaryService.getClientWorkoutDetail(id, workoutId));
        return "clients/workout";
    }

    @GetMapping("/{id}/machines/{userMachineId}")
    public String getClientMachineDetail(
            @PathVariable Long id,
            @PathVariable String userMachineId,
            @RequestParam(defaultValue = ClientSummaryService.PERIOD_ALL) String period,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) Long workoutId,
            Model model
    ) {
        model.addAttribute(
                "detail",
                summaryService.getClientMachineDetail(id, userMachineId, period, page, size, workoutId)
        );
        return "clients/machine";
    }

    @GetMapping("/new")
    public String createClientForm(Model model) {
        model.addAttribute("client", ClientDTO.empty());
        model.addAttribute("editing", false);
        return "clients/form";
    }

    @PostMapping
    public String createClient(
            @RequestParam String name,
            @RequestParam String email,
            @RequestParam String password,
            @RequestParam(defaultValue = "0") long credits,
            @RequestParam(defaultValue = "false") boolean verified,
            RedirectAttributes redirectAttributes
    ) {
        service.createClient(new CreateClientDTO(name, email, password, credits, verified));
        redirectAttributes.addFlashAttribute("successMessage", "Cliente criado com sucesso.");
        return "redirect:/clients";
    }

    @GetMapping("/{id}/edit")
    public String updateClientForm(@PathVariable Long id, Model model) {
        model.addAttribute("client", service.getClientById(id));
        model.addAttribute("editing", true);
        return "clients/form";
    }

    @PostMapping("/{id}")
    public String updateClient(
            @PathVariable Long id,
            @RequestParam String name,
            @RequestParam String email,
            @RequestParam(required = false) String password,
            @RequestParam(defaultValue = "0") long credits,
            @RequestParam(defaultValue = "false") boolean verified,
            RedirectAttributes redirectAttributes
    ) {
        service.updateClient(id, new UpdateClientDTO(name, email, password, credits, verified));
        redirectAttributes.addFlashAttribute("successMessage", "Cliente atualizado com sucesso.");
        return "redirect:/clients";
    }

    @PostMapping("/{id}/delete")
    public String deleteClient(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        service.deleteClient(id);
        redirectAttributes.addFlashAttribute("successMessage", "Cliente removido com sucesso.");
        return "redirect:/clients";
    }
}
